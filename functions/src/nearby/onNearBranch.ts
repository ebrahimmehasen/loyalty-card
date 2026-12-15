import { getFirestore, Timestamp, type Firestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { logger } from "firebase-functions/v2";

import { distanceMeters, isValidLatLng } from "../lib/geo.js";
import { fcmSender, sendToUser, type PushSender } from "../lib/push.js";
import { cairoDate, cairoDayStart, isOpenAt } from "../lib/time.js";
import { isSubscriptionActive } from "../stamp/stampCard.js";
import {
  cardId as makeCardId,
  type Branch,
  type BranchPrivate,
  type Brand,
  type Card,
  type NotificationTemplate,
  type UserProfile,
} from "../models.js";

/** فاضله كام ختم أو أقل عشان ياخد قالب "قريب من المكافأة" */
export const NEAR_REWARD_MAX = 3;
/** غايب أكتر من كام يوم عشان ياخد قالب "وحشتنا" */
export const WINBACK_DAYS = 14;
/** هامش فوق نصف قطر الفرع لو الجهاز بعت مكانه (دقة الـ GPS في الخلفية ضعيفة) */
export const NEARBY_TOLERANCE_M = 500;

export type TemplateKey = "normal" | "nearReward" | "winback";

/** القوالب الافتراضية (نفس قسم 4 في البلان) لو البراند ماعدّلش */
export const DEFAULT_TEMPLATES: Record<TemplateKey, NotificationTemplate> = {
  normal: {
    title: "☕ إنت قريب من {brandName}!",
    body: "فرع {branchName} على بُعد خطوات منك. اطلب من المنيو في التطبيق واكسب نقطتين بدل نقطة 🎁",
  },
  nearReward: { title: "فاضلك {remaining} نقط على {rewardTitle} ☕", body: "فرع {branchName} جنبك دلوقتي، عدّي علينا!" },
  winback: { title: "وحشتنا يا {firstName} 👋", body: "إنت قريب من فرع {branchName}. اطلب أونلاين وخد النقط ×2." },
};

/** المتغيرات المسموحة في القوالب (اللوحة بتعرضها للبراند) */
export const TEMPLATE_VARS = ["brandName", "branchName", "firstName", "remaining", "rewardTitle"] as const;
export type TemplateVars = Record<(typeof TEMPLATE_VARS)[number], string>;

export function fillTemplate(t: NotificationTemplate, vars: TemplateVars): NotificationTemplate {
  const fill = (s: string) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? vars[k as keyof TemplateVars] : m));
  return { title: fill(t.title), body: fill(t.body) };
}

export function pickTemplate(card: Pick<Card, "stamps" | "lastStampAt">, stampsRequired: number, now: Date): TemplateKey {
  const remaining = stampsRequired - card.stamps;
  if (remaining >= 1 && remaining <= NEAR_REWARD_MAX) return "nearReward";
  const last = card.lastStampAt?.toMillis();
  if (last !== undefined && now.getTime() - last > WINBACK_DAYS * 24 * 60 * 60 * 1000) return "winback";
  return "normal";
}

/** ليه ماتبعتش (للـ logs والتستات؛ التطبيق مش بيعرض حاجة) */
export type SkipReason =
  | "BRANCH_INACTIVE"
  | "BRANCH_CLOSED"
  | "TOO_FAR"
  | "NOT_OPTED_IN"
  | "NO_DEVICE"
  | "NO_CARD"
  | "VISITED_TODAY"
  | "ALREADY_NOTIFIED"
  | "SEND_FAILED";

export type NearbyResult = { sent: true; template: TemplateKey } | { sent: false; reason: SkipReason };

export interface NearbyInput {
  branchId: string;
  lat?: number;
  lng?: number;
}

export function parseNearbyInput(data: unknown): NearbyInput {
  const d = (data ?? {}) as Record<string, unknown>;
  const branchId = typeof d.branchId === "string" ? d.branchId : "";
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(branchId)) throw new HttpsError("invalid-argument", "INVALID_INPUT", { code: "INVALID_INPUT" });
  if (typeof d.lat === "number" && typeof d.lng === "number" && isValidLatLng(d.lat, d.lng)) {
    return { branchId, lat: d.lat, lng: d.lng };
  }
  return { branchId };
}

/**
 * العميل دخل نطاق فرع (Geofence Enter على الموبايل).
 * القواعد (قسم 4 في البلان): إشعار واحد في اليوم لكل براند، مفيش ختم أو طلب النهارده،
 * الفرع فاتح، والعميل موافق على الإشعارات.
 */
export async function nearBranchLogic(
  db: Firestore,
  uid: string,
  input: NearbyInput,
  send: PushSender,
  now = new Date(),
): Promise<NearbyResult> {
  const skip = (reason: SkipReason): NearbyResult => ({ sent: false, reason });

  const [branchSnap, privSnap, userSnap] = await Promise.all([
    db.doc(`branches/${input.branchId}`).get(),
    db.doc(`branchPrivate/${input.branchId}`).get(),
    db.doc(`users/${uid}`).get(),
  ]);
  const branch = branchSnap.data() as Branch | undefined;
  const priv = privSnap.data() as BranchPrivate | undefined;
  if (!branch || !branch.isActive || !isSubscriptionActive(priv?.subscription, now)) return skip("BRANCH_INACTIVE");
  if (!isOpenAt(branch.openingHours, now)) return skip("BRANCH_CLOSED");
  if (input.lat !== undefined && input.lng !== undefined) {
    const d = distanceMeters(input.lat, input.lng, branch.location.latitude, branch.location.longitude);
    if (d > (branch.radiusMeters ?? 300) + NEARBY_TOLERANCE_M) return skip("TOO_FAR");
  }

  const user = userSnap.data() as UserProfile | undefined;
  if (!user?.notificationsOptIn) return skip("NOT_OPTED_IN");
  if (!user.fcmTokens?.length) return skip("NO_DEVICE");

  const cardSnap = await db.doc(`cards/${makeCardId(branch.brandId, uid)}`).get();
  const card = cardSnap.data() as Card | undefined;
  if (!card) return skip("NO_CARD");

  const today = cairoDate(now);
  if (card.lastScanDate === today) return skip("VISITED_TODAY");
  const ordersToday = await db
    .collection("orders")
    .where("uid", "==", uid)
    .where("brandId", "==", branch.brandId)
    .where("createdAt", ">=", Timestamp.fromDate(cairoDayStart(now)))
    .limit(5)
    .get();
  if (ordersToday.docs.some((d) => d.data().status !== "cancelled")) return skip("VISITED_TODAY");

  const brand = (await db.doc(`brands/${branch.brandId}`).get()).data() as Brand | undefined;
  if (!brand) return skip("BRANCH_INACTIVE");
  const key = pickTemplate(card, brand.reward.stampsRequired, now);
  const template = brand.notificationTemplates?.[key] ?? DEFAULT_TEMPLATES[key];
  const msg = fillTemplate(template, {
    brandName: brand.name,
    branchName: branch.name,
    firstName: (user.name ?? "").trim().split(/\s+/)[0] ?? "",
    remaining: String(Math.max(0, brand.reward.stampsRequired - card.stamps)),
    rewardTitle: brand.reward.rewardTitle,
  });

  // سجل اليوم بـ create: لو فرعين من نفس البراند دخلوا مع بعض، واحد بس يكسب
  const logRef = db.doc(`notificationLog/${uid}_${branch.brandId}_${today}`);
  try {
    await logRef.create({ uid, brandId: branch.brandId, branchId: input.branchId, template: key, sentAt: Timestamp.fromDate(now) });
  } catch (e) {
    if ((e as { code?: number }).code === 6) return skip("ALREADY_NOTIFIED"); // ALREADY_EXISTS
    throw e;
  }

  const ok = await sendToUser(
    db,
    uid,
    { ...msg, channel: "nearby", data: { type: "nearby", branchId: input.branchId, brandId: branch.brandId, template: key } },
    send,
    user.fcmTokens,
  );
  if (!ok) {
    // يتبعت تاني لو دخل نطاق فرع بعد كده النهارده
    await logRef.delete();
    return skip("SEND_FAILED");
  }
  return { sent: true, template: key };
}

export const onNearBranch = onCall(async (request): Promise<NearbyResult> => {
  if (!request.auth) throw new HttpsError("unauthenticated", "UNAUTHENTICATED", { code: "UNAUTHENTICATED" });
  const input = parseNearbyInput(request.data);
  try {
    const res = await nearBranchLogic(getFirestore(), request.auth.uid, input, fcmSender);
    logger.info("onNearBranch", { uid: request.auth.uid, branchId: input.branchId, ...res });
    return res;
  } catch (e) {
    logger.error("onNearBranch failed", e);
    throw new HttpsError("internal", "INTERNAL", { code: "INTERNAL" });
  }
});
