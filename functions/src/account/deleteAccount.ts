import { getAuth, type Auth } from "firebase-admin/auth";
import { FieldValue, getFirestore, type DocumentReference, type Firestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { logger } from "firebase-functions";
import { HttpsError, onCall } from "firebase-functions/v2/https";

import type { AuthClaims, OrderStatus } from "../models.js";

/**
 * مسح حساب العميل (شرط Apple وGoogle Play).
 *
 * بيتمسح: users/{uid}، كل كروته، أكواد الصرف، سجل إشعارات القرب، صوره في Storage، وحساب الـ Auth.
 * بيتشال منه الاسم والموبايل والصورة (ومش بيتمسح): الطلبات وسجل الأختام، عشان أرقام البراند
 * (عدد الزيارات والطلبات) ماتتغيرش. بيبقوا مربوطين بـ uid = "deleted" ومن غير لوكيشن.
 * campaigns/{id}/opens/{uid} بيفضل (مفيهوش غير الـ uid اللي مابقاش مربوط بحد).
 */

export type DeleteAccountErrorCode = "UNAUTHENTICATED" | "STAFF_ACCOUNT" | "OPEN_ORDERS";

export class DeleteAccountError extends Error {
  constructor(public code: DeleteAccountErrorCode) {
    super(code);
  }
}

export const DELETED_UID = "deleted";
export const DELETED_NAME = "عميل محذوف";
const OPEN: OrderStatus[] = ["pending", "accepted", "ready"];

export interface DeleteAccountDeps {
  auth: Auth;
  /** بيمسح كل الملفات اللي تحت users/{uid}/ */
  removeFiles: (uid: string) => Promise<void>;
}

export async function deleteAccountLogic(db: Firestore, uid: string, claims: AuthClaims, deps: DeleteAccountDeps) {
  // حسابات الموظفين بتتقفل من لوحة الأدمن، مش من التطبيق
  if (claims.role && claims.role !== "customer") throw new DeleteAccountError("STAFF_ACCOUNT");

  const orders = await db.collection("orders").where("uid", "==", uid).get();
  // طلب الفرع شغال عليه دلوقتي: لازم يخلص أو يتلغي الأول
  if (orders.docs.some((d) => OPEN.includes(d.get("status")))) throw new DeleteAccountError("OPEN_ORDERS");

  const [cards, events, codes, logs] = await Promise.all([
    db.collection("cards").where("uid", "==", uid).get(),
    db.collection("stampEvents").where("uid", "==", uid).get(),
    db.collection("redeemCodes").where("uid", "==", uid).get(),
    db.collection("notificationLog").where("uid", "==", uid).get(),
  ]);

  const writer = db.bulkWriter();
  const del = (ref: DocumentReference) => void writer.delete(ref);
  [...cards.docs, ...codes.docs, ...logs.docs].forEach((d) => del(d.ref));
  events.docs.forEach((d) =>
    writer.update(d.ref, { uid: DELETED_UID, cardId: DELETED_UID, location: FieldValue.delete() }),
  );
  orders.docs.forEach((d) =>
    writer.update(d.ref, {
      uid: DELETED_UID,
      customerName: DELETED_NAME,
      customerPhone: FieldValue.delete(),
      customerPhotoUrl: FieldValue.delete(),
    }),
  );
  del(db.doc(`users/${uid}`));
  await writer.close();

  await deps.removeFiles(uid);
  try {
    await deps.auth.deleteUser(uid);
  } catch (e) {
    if ((e as { code?: string }).code !== "auth/user-not-found") throw e;
  }

  const counts = { cards: cards.size, stampEvents: events.size, orders: orders.size, redeemCodes: codes.size, notificationLog: logs.size };
  logger.info("account deleted", { uid, ...counts });
  return { deleted: true, ...counts };
}

export const deleteAccount = onCall(async (request) => {
  try {
    if (!request.auth) throw new DeleteAccountError("UNAUTHENTICATED");
    return await deleteAccountLogic(getFirestore(), request.auth.uid, request.auth.token as AuthClaims, {
      auth: getAuth(),
      removeFiles: async (uid) => {
        try {
          await getStorage().bucket().deleteFiles({ prefix: `users/${uid}/` });
        } catch (e) {
          // المشروع لسه ملوش Storage (من غير Blaze): مفيش صور أصلاً تتمسح
          if ((e as { code?: number }).code !== 404) throw e;
          logger.warn("deleteAccount: no storage bucket, skipped files", { uid });
        }
      },
    });
  } catch (e) {
    if (e instanceof DeleteAccountError) {
      const status = e.code === "UNAUTHENTICATED" ? "unauthenticated" : "failed-precondition";
      throw new HttpsError(status, e.code, { code: e.code });
    }
    logger.error("deleteAccount failed", e);
    throw new HttpsError("internal", "INTERNAL");
  }
});
