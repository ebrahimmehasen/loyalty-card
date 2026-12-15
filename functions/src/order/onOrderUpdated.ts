import { FieldValue, getFirestore, Timestamp, type Firestore } from "firebase-admin/firestore";
import { onDocumentUpdatedWithAuthContext } from "firebase-functions/v2/firestore";

import { fcmSender, sendToUser, type PushMessage, type PushSender } from "../lib/push.js";
import { cardId as makeCardId, type Card, type Order, type OrderStatus } from "../models.js";

export type { PushMessage, PushSender };

/** الطلب من التطبيق بياخد نقطتين بدل نقطة */
export const ORDER_POINTS = 2;

export function orderPush(order: Order, orderId: string, status: OrderStatus): PushMessage | null {
  const branch = order.branchName ?? "";
  const brand = order.brandName ?? "";
  const data = { type: "order", orderId, status };
  switch (status) {
    case "accepted":
      return { title: "طلبك اتقبل ☕", body: `${branch} بيحضّر طلبك دلوقتي`, data };
    case "ready":
      return { title: "طلبك جاهز! 🎉", body: `استلمه من فرع ${branch}`, data };
    case "completed":
      return { title: "بالهنا والشفا 😋", body: `اتضافلك ${ORDER_POINTS} نقطة على كارت ${brand}`, data };
    case "cancelled":
      return { title: "طلبك اتلغى", body: `${branch} مقدرش يكمّل الطلب. تقدر تطلب تاني في أي وقت`, data };
    default:
      return null;
  }
}

/**
 * بيتنفّذ مع كل تعديل على طلب:
 * 1) يسجّل التغيير في statusHistory (مين ومتى)
 * 2) لو اتسلّم: نقطتين على الكارت (ويعمله لو مش موجود) + stampEvent من نوع order — مرة واحدة بس
 * 3) إشعار للعميل (إلا لو هو اللي لغى)
 */
export async function handleOrderUpdate(
  db: Firestore,
  orderId: string,
  before: Order,
  after: Order,
  actorUid: string | undefined,
  send: PushSender,
  now = new Date(),
): Promise<{ pointsAwarded: boolean; notified: boolean }> {
  if (before.status === after.status) return { pointsAwarded: false, notified: false };

  const orderRef = db.doc(`orders/${orderId}`);
  const nowTs = Timestamp.fromDate(now);
  const historyEntry = { status: after.status, at: nowTs, by: actorUid ?? "system" };
  let pointsAwarded = false;

  if (after.status === "completed") {
    pointsAwarded = await db.runTransaction(async (tx) => {
      const fresh = await tx.get(orderRef);
      const o = fresh.data() as Order | undefined;
      if (!o || o.pointsAwarded) return false; // اتحسبت قبل كده (الـ trigger ممكن يتنفّذ مرتين)

      const cardRef = db.doc(`cards/${makeCardId(o.brandId, o.uid)}`);
      const cardSnap = await tx.get(cardRef);
      const profile = {
        customerName: o.customerName,
        ...(o.customerPhone ? { customerPhone: o.customerPhone } : {}),
        ...(o.customerPhotoUrl ? { customerPhotoUrl: o.customerPhotoUrl } : {}),
      };
      if (cardSnap.exists) {
        tx.update(cardRef, {
          ...profile,
          stamps: FieldValue.increment(ORDER_POINTS),
          totalStampsEver: FieldValue.increment(ORDER_POINTS),
          lastStampAt: nowTs,
          lastVisitBranchId: o.branchId,
          // lastScanDate مبيتغيّرش: الطلب مش بيتحسب في "ختم واحد في اليوم"
        });
      } else {
        const card: Card = {
          brandId: o.brandId,
          uid: o.uid,
          ...profile,
          stamps: ORDER_POINTS,
          totalStampsEver: ORDER_POINTS,
          rewardsRedeemed: 0,
          lastStampAt: nowTs,
          lastVisitBranchId: o.branchId,
          joinedAt: nowTs,
          joinedBranchId: o.branchId,
        };
        tx.set(cardRef, card);
      }
      tx.set(db.collection("stampEvents").doc(), {
        cardId: cardRef.id,
        brandId: o.brandId,
        uid: o.uid,
        branchId: o.branchId,
        ...(o.branchName ? { branchName: o.branchName } : {}),
        type: "order",
        points: ORDER_POINTS,
        orderId,
        createdAt: nowTs,
      });
      tx.update(orderRef, { pointsAwarded: true, statusHistory: FieldValue.arrayUnion(historyEntry) });
      return true;
    });
  }
  if (!pointsAwarded) {
    await orderRef.update({ statusHistory: FieldValue.arrayUnion(historyEntry) });
  }

  // العميل لغى بنفسه: مفيش داعي نبعتله
  if (actorUid === after.uid) return { pointsAwarded, notified: false };
  const msg = orderPush(after, orderId, after.status);
  if (!msg) return { pointsAwarded, notified: false };

  const notified = await sendToUser(db, after.uid, { ...msg, channel: "orders" }, send);
  return { pointsAwarded, notified };
}

export const onOrderUpdated = onDocumentUpdatedWithAuthContext("orders/{orderId}", async (event) => {
  const change = event.data;
  if (!change) return;
  await handleOrderUpdate(
    getFirestore(),
    event.params.orderId,
    change.before.data() as Order,
    change.after.data() as Order,
    event.authId,
    fcmSender,
  );
});
