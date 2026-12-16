import { Timestamp, type Firestore } from "firebase-admin/firestore";
import { logger } from "firebase-functions/v2";
import { onDocumentCreated } from "firebase-functions/v2/firestore";

import { cairoDayStart } from "../lib/time.js";
import { fcmSender, sendToUser, type PushSender } from "../lib/push.js";
import type { Brand, Card, UserProfile } from "../models.js";

/**
 * إشعار لعملاء البراند من لوحة الفرع (برومبت 8).
 * الموظف بيعمل campaigns/{id} (scope=brand) والـ trigger ده بيبعته على طول.
 * الحملات العامة والمجدولة (scope=global أو scheduledAt) بتاعة لوحة الأدمن (برومبت 9).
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
  segment: Segment;
  scheduledAt?: Timestamp;
  sentAt?: Timestamp;
  status?: "sent" | "failed";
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

function valid(c: CampaignDoc): boolean {
  const days = c.segment?.days;
  return (
    typeof c.title === "string" && c.title.trim().length > 0 && c.title.length <= TITLE_MAX &&
    typeof c.body === "string" && c.body.trim().length > 0 && c.body.length <= BODY_MAX &&
    ["all", "inactive", "nearReward"].includes(c.segment?.type) &&
    (c.segment.type !== "inactive" || (Number.isInteger(days) && days! >= 1 && days! <= 365))
  );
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
    if (!c || c.scope !== "brand" || !c.brandId || c.scheduledAt || c.status || c.sentAt) return { skip: true as const };
    if (!valid(c)) return { skip: false as const, fail: "INVALID" as const };
    const today = await tx.get(
      db.collection("campaigns")
        .where("brandId", "==", c.brandId)
        .where("sentAt", ">=", Timestamp.fromDate(cairoDayStart(now))),
    );
    const sentToday = today.docs.filter((d) => d.get("status") === "sent").length;
    if (sentToday >= MAX_BRAND_CAMPAIGNS_PER_DAY) return { skip: false as const, fail: "DAILY_LIMIT" as const };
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

  const brand = (await db.doc(`brands/${c.brandId}`).get()).data() as Brand | undefined;
  if (!brand) {
    await ref.update({ status: "failed", error: "BRAND_NOT_FOUND" });
    return { status: "failed", error: "BRAND_NOT_FOUND" };
  }

  const cards = await db.collection("cards").where("brandId", "==", c.brandId).get();
  const targets = cards.docs
    .map((d) => ({ id: d.id, card: d.data() as Card }))
    .filter(({ card }) => inSegment(card, c.segment, brand.reward.stampsRequired, now));

  let sent = 0;
  let targeted = 0;
  for (let i = 0; i < targets.length; i += 100) {
    const chunk = targets.slice(i, i + 100);
    const users = await db.getAll(...chunk.map(({ card }) => db.doc(`users/${card.uid}`)));
    // الإشعارات التسويقية للي وافق عليها بس
    const ready = chunk
      .map((t, j) => ({ ...t, user: users[j].data() as UserProfile | undefined }))
      .filter(({ user }) => user?.notificationsOptIn && (user.fcmTokens?.length ?? 0) > 0);
    targeted += ready.length;
    for (let k = 0; k < ready.length; k += PARALLEL) {
      const results = await Promise.all(
        ready.slice(k, k + PARALLEL).map(({ id, card, user }) =>
          sendToUser(
            db,
            card.uid,
            {
              title: c.title.trim(),
              body: c.body.trim(),
              channel: "offers",
              data: { type: "campaign", campaignId, brandId: c.brandId!, cardId: id },
            },
            send,
            user!.fcmTokens,
          ),
        ),
      );
      sent += results.filter(Boolean).length;
    }
  }

  await ref.update({ "stats.sent": sent, "stats.targeted": targeted });
  logger.info("campaign sent", { campaignId, brandId: c.brandId, segment: c.segment.type, targeted, sent });
  return { status: "sent", sent, targeted };
}

export const onCampaignCreated = onDocumentCreated("campaigns/{campaignId}", async (event) => {
  await sendCampaignLogic(event.data!.ref.firestore, event.params.campaignId, fcmSender);
});
