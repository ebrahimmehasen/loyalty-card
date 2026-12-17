import { FieldValue, getFirestore, Timestamp, type Firestore } from "firebase-admin/firestore";
import { logger } from "firebase-functions/v2";
import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";

import { cairoDayStart } from "../lib/time.js";
import { fcmSender, sendToUser, type PushSender } from "../lib/push.js";
import type { Brand, Card, UserProfile } from "../models.js";

/**
 * الحملات (الإعلانات):
 * - scope=brand: من لوحة الفرع (برومبت 8) لعملاء البراند، بتتبعت على طول، وليها حد في اليوم.
 * - scope=global: من لوحة الأدمن (برومبت 9). من غير brandId = كل عملاء المنصة (شريحة all بس)؛
 *   مع brandId = عملاء البراند ده بالشريحة. ممكن تبقى مجدولة: status="scheduled" + scheduledAt،
 *   والـ Scheduler كل 5 دقايق بيبعت اللي ميعادها جه. مفيش حد يومي لحملات الأدمن.
 */

/** حملات البراند في اليوم (بتوقيت القاهرة) عشان العملاء مايتزعجوش */
export const MAX_BRAND_CAMPAIGNS_PER_DAY = 2;
export const TITLE_MAX = 65;
export const BODY_MAX = 180;
const DAY_MS = 24 * 60 * 60 * 1000;
const PARALLEL = 20;

export type SegmentType = "all" | "inactive" | "nearReward";
export interface Segment {
  type: SegmentType;
  days?: number;
}

export interface CampaignDoc {
  scope: "global" | "brand";
  brandId?: string;
  title: string;
  body: string;
  image?: string;
  link?: string;
  segment: Segment;
  scheduledAt?: Timestamp;
  sentAt?: Timestamp;
  status?: "scheduled" | "sent" | "failed";
  createdBy: string;
  createdAt: Timestamp;
}

export type CampaignOutcome =
  | { status: "sent"; sent: number; targeted: number }
  | { status: "failed"; error: "INVALID" | "DAILY_LIMIT" | "BRAND_NOT_FOUND" }
  | { status: "skipped" };

/** هل الكارت ده جوه الشريحة؟ (نفس المنطق في apps/web/src/lib/segments.ts للعدّ في الـ Preview) */
export function inSegment(card: Pick<Card, "stamps" | "lastStampAt" | "joinedAt">, seg: Segment, stampsRequired: number, now: Date): boolean {
  switch (seg.type) {
    case "all":
      return true;
    case "inactive": {
      const last = (card.lastStampAt ?? card.joinedAt)?.toMillis() ?? 0;
      return now.getTime() - last >= (seg.days ?? 14) * DAY_MS;
    }
    case "nearReward": {
      const remaining = stampsRequired - (card.stamps ?? 0);
      return remaining >= 1 && remaining <= 3;
    }
  }
}

const isHttps = (u: unknown) => typeof u === "string" && /^https:\/\/\S+$/.test(u) && u.length <= 500;
/** صورة الإعلان: HTTPS، أو Storage Emulator (http://127.0.0.1) وإحنا شغالين على الـ Emulator */
const isImage = (u: unknown) =>
  isHttps(u) || (process.env.FUNCTIONS_EMULATOR === "true" && typeof u === "string" && /^http:\/\/(127\.0\.0\.1|localhost):\d+\/\S+$/.test(u));
/** لينك جوه التطبيق (/card/x، /order) أو موقع HTTPS */
const isLink = (u: unknown) => isHttps(u) || (typeof u === "string" && /^\/[A-Za-z0-9/_?=&-]*$/.test(u) && u.length <= 200);

function valid(c: CampaignDoc): boolean {
  const days = c.segment?.days;
  return (
    typeof c.title === "string" && c.title.trim().length > 0 && c.title.length <= TITLE_MAX &&
    typeof c.body === "string" && c.body.trim().length > 0 && c.body.length <= BODY_MAX &&
    ["all", "inactive", "nearReward"].includes(c.segment?.type) &&
    (c.segment.type !== "inactive" || (Number.isInteger(days) && days! >= 1 && days! <= 365)) &&
    // لكل عملاء المنصة مفيش كروت نحسب منها الشريحة
    (c.scope === "brand" ? !!c.brandId : !!c.brandId || c.segment.type === "all") &&
    (c.image === undefined || isImage(c.image)) &&
    (c.link === undefined || isLink(c.link))
  );
}

/** الحملة دي ينفع تتبعت دلوقتي؟ (جديدة ومش مجدولة، أو مجدولة وميعادها جه) */
function isDue(c: CampaignDoc, now: Date): boolean {
  if (c.sentAt) return false;
  if (c.status === "scheduled") return !!c.scheduledAt && c.scheduledAt.toMillis() <= now.getTime();
  return !c.status && !c.scheduledAt;
}

export async function sendCampaignLogic(
  db: Firestore,
  campaignId: string,
  send: PushSender,
  now: Date = new Date(),
): Promise<CampaignOutcome> {
  const ref = db.doc(`campaigns/${campaignId}`);

  // قفل: أول trigger بس اللي بيبعت (الـ triggers ممكن تتكرر)، وحد الحملات في اليوم
  const claim = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const c = snap.data() as CampaignDoc | undefined;
    if (!c || !isDue(c, now)) return { skip: true as const };
    if (!valid(c)) return { skip: false as const, fail: "INVALID" as const };
    if (c.scope === "brand") {
      const today = await tx.get(
        db.collection("campaigns")
          .where("brandId", "==", c.brandId)
          .where("sentAt", ">=", Timestamp.fromDate(cairoDayStart(now))),
      );
      // حملات الأدمن (global) مابتتحسبش في حد البراند
      const sentToday = today.docs.filter((d) => d.get("status") === "sent" && d.get("scope") === "brand").length;
      if (sentToday >= MAX_BRAND_CAMPAIGNS_PER_DAY) return { skip: false as const, fail: "DAILY_LIMIT" as const };
    }
    // بنعلّم إنها اتبعتت قبل الإرسال عشان الحد يتحسب صح لو حملتين اتعملوا مع بعض
    tx.update(ref, { status: "sent", sentAt: Timestamp.fromDate(now), stats: { sent: 0, opened: 0, targeted: 0 } });
    return { skip: false as const, campaign: c };
  });

  if (claim.skip) return { status: "skipped" };
  if ("fail" in claim && claim.fail) {
    await ref.update({ status: "failed", error: claim.fail, sentAt: Timestamp.fromDate(now) });
    return { status: "failed", error: claim.fail };
  }
  const c = claim.campaign!;

  // الجمهور: كروت البراند (بالشريحة)، أو كل عملاء المنصة
  type Target = { uid: string; cardId?: string; brandId?: string };
  let targets: Target[];
  if (c.brandId) {
    const brand = (await db.doc(`brands/${c.brandId}`).get()).data() as Brand | undefined;
    if (!brand) {
      await ref.update({ status: "failed", error: "BRAND_NOT_FOUND" });
      return { status: "failed", error: "BRAND_NOT_FOUND" };
    }
    const cards = await db.collection("cards").where("brandId", "==", c.brandId).get();
    targets = cards.docs
      .map((d) => ({ id: d.id, card: d.data() as Card }))
      .filter(({ card }) => inSegment(card, c.segment, brand.reward.stampsRequired, now))
      .map(({ id, card }) => ({ uid: card.uid, cardId: id, brandId: c.brandId }));
  } else {
    const users = await db.collection("users").where("role", "==", "customer").where("notificationsOptIn", "==", true).select().get();
    targets = users.docs.map((d) => ({ uid: d.id }));
  }

  const base: Record<string, string> = { type: "campaign", campaignId, ...(c.link ? { link: c.link } : {}) };
  let sent = 0;
  let targeted = 0;
  for (let i = 0; i < targets.length; i += 100) {
    const chunk = targets.slice(i, i + 100);
    const users = await db.getAll(...chunk.map((t) => db.doc(`users/${t.uid}`)));
    // الإشعارات التسويقية للي وافق عليها بس
    const ready = chunk
      .map((t, j) => ({ ...t, user: users[j].data() as UserProfile | undefined }))
      .filter(({ user }) => user?.notificationsOptIn && (user.fcmTokens?.length ?? 0) > 0);
    targeted += ready.length;
    for (let k = 0; k < ready.length; k += PARALLEL) {
      const results = await Promise.all(
        ready.slice(k, k + PARALLEL).map((t) =>
          sendToUser(
            db,
            t.uid,
            {
              title: c.title.trim(),
              body: c.body.trim(),
              channel: "offers",
              ...(c.image ? { imageUrl: c.image } : {}),
              data: { ...base, ...(t.brandId ? { brandId: t.brandId } : {}), ...(t.cardId ? { cardId: t.cardId } : {}) },
            },
            send,
            t.user!.fcmTokens,
          ),
        ),
      );
      sent += results.filter(Boolean).length;
    }
  }

  await ref.update({ "stats.sent": sent, "stats.targeted": targeted });
  logger.info("campaign sent", { campaignId, scope: c.scope, brandId: c.brandId, segment: c.segment.type, targeted, sent });
  return { status: "sent", sent, targeted };
}

export const onCampaignCreated = onDocumentCreated("campaigns/{campaignId}", async (event) => {
  await sendCampaignLogic(event.data!.ref.firestore, event.params.campaignId, fcmSender);
});

/**
 * اللوحة بتعمل الحملة في Firestore (القواعد بتتحقق منها) وبعدها بتنادي ده عشان تتبعت،
 * بدل onCampaignCreated (من غير triggers = من غير Blaze). sendCampaignLogic عليها قفل،
 * فلو اتنادت مرتين أو الحملة مجدولة لسه، مش هتتبعت مرتين.
 */
export async function sendCampaignNowLogic(db: Firestore, uid: string, data: unknown, send: PushSender, now = new Date()) {
  const campaignId = (data as { campaignId?: unknown })?.campaignId;
  if (typeof campaignId !== "string" || !campaignId || campaignId.length > 128 || campaignId.includes("/")) {
    throw new HttpsError("invalid-argument", "INVALID_ARGUMENT", { code: "INVALID_ARGUMENT" });
  }
  const snap = await db.doc(`campaigns/${campaignId}`).get();
  // اللي عمل الحملة بس (القواعد بتجبر createdBy = اللي عامل Login)
  if (!snap.exists || snap.get("createdBy") !== uid) throw new HttpsError("not-found", "NOT_FOUND", { code: "NOT_FOUND" });
  return sendCampaignLogic(db, campaignId, send, now);
}

export const sendCampaign = onCall(async (req) => {
  if (!req.auth) throw new HttpsError("unauthenticated", "UNAUTHENTICATED");
  return sendCampaignNowLogic(getFirestore(), req.auth.uid, req.data, fcmSender);
});

/** الحملات المجدولة اللي ميعادها جه */
export async function dispatchScheduledLogic(db: Firestore, send: PushSender, now = new Date()): Promise<number> {
  const due = await db
    .collection("campaigns")
    .where("status", "==", "scheduled")
    .where("scheduledAt", "<=", Timestamp.fromDate(now))
    .limit(20)
    .get();
  for (const d of due.docs) await sendCampaignLogic(db, d.id, send, now);
  return due.size;
}

export const dispatchScheduledCampaigns = onSchedule({ schedule: "every 5 minutes", timeZone: "Africa/Cairo" }, async () => {
  await dispatchScheduledLogic(getFirestore(), fcmSender);
});

/** العميل فتح الإشعار: بنعدّه مرة واحدة لكل عميل */
export async function campaignOpenedLogic(db: Firestore, uid: string, data: unknown): Promise<{ counted: boolean }> {
  const campaignId = (data as { campaignId?: unknown })?.campaignId;
  if (typeof campaignId !== "string" || !campaignId || campaignId.length > 128 || campaignId.includes("/")) return { counted: false };
  const ref = db.doc(`campaigns/${campaignId}`);
  const openRef = ref.collection("opens").doc(uid);
  return db.runTransaction(async (tx) => {
    const [c, o] = await Promise.all([tx.get(ref), tx.get(openRef)]);
    if (!c.exists || c.get("status") !== "sent" || o.exists) return { counted: false };
    tx.create(openRef, { at: FieldValue.serverTimestamp() });
    tx.update(ref, { "stats.opened": FieldValue.increment(1) });
    return { counted: true };
  });
}

export const campaignOpened = onCall(async (req) => {
  if (!req.auth) throw new HttpsError("unauthenticated", "UNAUTHENTICATED");
  return campaignOpenedLogic(getFirestore(), req.auth.uid, req.data);
});
