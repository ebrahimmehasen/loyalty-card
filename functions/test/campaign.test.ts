import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore, Timestamp, type Firestore } from "firebase-admin/firestore";

import { inSegment, MAX_BRAND_CAMPAIGNS_PER_DAY, sendCampaignLogic } from "../src/campaign/sendCampaign";
import type { PushMessage, PushSender } from "../src/lib/push";

const PROJECT = "demo-loyalty";
const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date("2026-12-15T10:00:00Z");
let db: Firestore;

const sent: { fids: string[]; msg: PushMessage }[] = [];
const sender: PushSender = async (fids, msg) => {
  sent.push({ fids, msg });
  return { invalidTokens: [] };
};

async function clear() {
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: "DELETE" });
}

const ts = (daysAgo: number) => Timestamp.fromMillis(NOW.getTime() - daysAgo * DAY);

/** 4 عملاء: u1 قريب من المكافأة، u2 غايب 30 يوم، u3 مش موافق على الإشعارات، u4 ملوش جهاز */
async function seed() {
  await db.doc("brands/brandA").set({ name: "كافيه A", theme: {}, reward: { stampsRequired: 10, rewardTitle: "مشروب" } });
  const customers = [
    { uid: "u1", stamps: 8, last: 1, optIn: true, tokens: ["fid-1"] },
    { uid: "u2", stamps: 2, last: 30, optIn: true, tokens: ["fid-2"] },
    { uid: "u3", stamps: 9, last: 2, optIn: false, tokens: ["fid-3"] },
    { uid: "u4", stamps: 7, last: 40, optIn: true, tokens: [] },
  ];
  await Promise.all(
    customers.flatMap((c) => [
      db.doc(`users/${c.uid}`).set({ name: c.uid, role: "customer", notificationsOptIn: c.optIn, fcmTokens: c.tokens }),
      db.doc(`cards/brandA_${c.uid}`).set({
        brandId: "brandA", uid: c.uid, customerName: c.uid, stamps: c.stamps, totalStampsEver: c.stamps, rewardsRedeemed: 0,
        lastStampAt: ts(c.last), joinedAt: ts(60), joinedBranchId: "b1",
      }),
    ]),
  );
}

async function campaign(id: string, extra: Record<string, unknown> = {}) {
  await db.doc(`campaigns/${id}`).set({
    scope: "brand", brandId: "brandA", title: "عرض النهارده ☕", body: "خصم 20% على كل المشروبات",
    segment: { type: "all" }, createdBy: "staff", createdAt: Timestamp.fromDate(NOW), ...extra,
  });
}

beforeAll(() => {
  if (!getApps().length) initializeApp({ projectId: PROJECT });
  db = getFirestore();
});
beforeEach(async () => {
  await clear();
  sent.length = 0;
  await seed();
});

describe("inSegment", () => {
  const card = (stamps: number, lastDaysAgo?: number) => ({ stamps, joinedAt: ts(100), ...(lastDaysAgo !== undefined ? { lastStampAt: ts(lastDaysAgo) } : {}) });
  test("nearReward = 1 to 3 stamps left", () => {
    expect(inSegment(card(7), { type: "nearReward" }, 10, NOW)).toBe(true);
    expect(inSegment(card(9), { type: "nearReward" }, 10, NOW)).toBe(true);
    expect(inSegment(card(10), { type: "nearReward" }, 10, NOW)).toBe(false);
    expect(inSegment(card(6), { type: "nearReward" }, 10, NOW)).toBe(false);
  });
  test("inactive uses last stamp, or join date if never stamped", () => {
    expect(inSegment(card(1, 20), { type: "inactive", days: 14 }, 10, NOW)).toBe(true);
    expect(inSegment(card(1, 3), { type: "inactive", days: 14 }, 10, NOW)).toBe(false);
    expect(inSegment(card(0), { type: "inactive", days: 30 }, 10, NOW)).toBe(true);
  });
});

describe("sendCampaignLogic", () => {
  test("all: sends only to opted-in customers with a device", async () => {
    await campaign("c1");
    const r = await sendCampaignLogic(db, "c1", sender, NOW);
    expect(r).toEqual({ status: "sent", sent: 2, targeted: 2 });
    expect(sent.map((s) => s.fids[0]).sort()).toEqual(["fid-1", "fid-2"]);
    expect(sent[0].msg).toMatchObject({ title: "عرض النهارده ☕", channel: "offers", data: { type: "campaign", brandId: "brandA" } });
    const doc = (await db.doc("campaigns/c1").get()).data()!;
    expect(doc.status).toBe("sent");
    expect(doc.stats).toEqual({ sent: 2, opened: 0, targeted: 2 });
  });

  test("segments: nearReward and inactive", async () => {
    await campaign("near", { segment: { type: "nearReward" } });
    expect(await sendCampaignLogic(db, "near", sender, NOW)).toMatchObject({ sent: 1 });
    expect(sent[0].msg.data.cardId).toBe("brandA_u1");
    sent.length = 0;
    await campaign("away", { segment: { type: "inactive", days: 14 } });
    expect(await sendCampaignLogic(db, "away", sender, NOW)).toMatchObject({ sent: 1 });
    expect(sent[0].fids).toEqual(["fid-2"]);
  });

  test("runs once even if the trigger repeats", async () => {
    await campaign("c1");
    await sendCampaignLogic(db, "c1", sender, NOW);
    expect(await sendCampaignLogic(db, "c1", sender, NOW)).toEqual({ status: "skipped" });
    expect(sent).toHaveLength(2);
  });

  test(`daily limit: ${MAX_BRAND_CAMPAIGNS_PER_DAY} per brand per day`, async () => {
    for (let i = 0; i < MAX_BRAND_CAMPAIGNS_PER_DAY; i++) {
      await campaign(`c${i}`);
      expect((await sendCampaignLogic(db, `c${i}`, sender, NOW)).status).toBe("sent");
    }
    await campaign("extra");
    expect(await sendCampaignLogic(db, "extra", sender, NOW)).toEqual({ status: "failed", error: "DAILY_LIMIT" });
    expect((await db.doc("campaigns/extra").get()).get("error")).toBe("DAILY_LIMIT");
    // اليوم اللي بعده يتبعت عادي
    await campaign("tomorrow");
    expect((await sendCampaignLogic(db, "tomorrow", sender, new Date(NOW.getTime() + DAY))).status).toBe("sent");
  });

  test("rejects invalid text, skips global and scheduled campaigns", async () => {
    await campaign("long", { title: "x".repeat(66) });
    expect(await sendCampaignLogic(db, "long", sender, NOW)).toEqual({ status: "failed", error: "INVALID" });
    await campaign("g", { scope: "global", brandId: null });
    expect(await sendCampaignLogic(db, "g", sender, NOW)).toEqual({ status: "skipped" });
    await campaign("later", { scheduledAt: ts(-1) });
    expect(await sendCampaignLogic(db, "later", sender, NOW)).toEqual({ status: "skipped" });
    expect(sent).toHaveLength(0);
  });
});
