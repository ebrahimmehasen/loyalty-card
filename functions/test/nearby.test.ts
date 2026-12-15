import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore, GeoPoint, Timestamp, type Firestore } from "firebase-admin/firestore";

import {
  DEFAULT_TEMPLATES,
  fillTemplate,
  nearBranchLogic,
  pickTemplate,
  type NearbyResult,
} from "../src/nearby/onNearBranch";
import { cairoDayStart } from "../src/lib/time";
import type { PushMessage, PushSender } from "../src/lib/push";

const PROJECT = "demo-loyalty";
const DAY = 24 * 60 * 60 * 1000;
// 2026-12-15 10:00 UTC = 12:00 القاهرة، ثلاثاء
const NOW = new Date("2026-12-15T10:00:00Z");
let db: Firestore;

const sent: { fids: string[]; msg: PushMessage }[] = [];
const sender: PushSender = async (fids, msg) => {
  sent.push({ fids, msg });
  return { invalidTokens: [] };
};

async function clear() {
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, {
    method: "DELETE",
  });
}

async function seed(opts: { stamps?: number; lastStampDaysAgo?: number; optIn?: boolean; card?: boolean; hours?: object; templates?: object } = {}) {
  const writes = [
    db.doc("brands/brandA").set({
      name: "كافيه A",
      theme: {},
      reward: { stampsRequired: 10, rewardTitle: "مشروب مجاني" },
      ownerId: "o",
      ...(opts.templates ? { notificationTemplates: opts.templates } : {}),
    }),
    db.doc("branches/b1").set({
      brandId: "brandA",
      name: "وسط البلد",
      address: "",
      location: new GeoPoint(30.0444, 31.2357),
      geohash: "",
      radiusMeters: 300,
      openingHours: opts.hours ?? {},
      isActive: true,
    }),
    db.doc("branchPrivate/b1").set({ brandId: "brandA", qrToken: "t", subscription: { endDate: Timestamp.fromMillis(NOW.getTime() + 30 * DAY) } }),
    db.doc("users/cust1").set({ name: "سارة أحمد", role: "customer", fcmTokens: ["fid1"], notificationsOptIn: opts.optIn ?? true }),
  ];
  if (opts.card !== false) {
    writes.push(
      db.doc("cards/brandA_cust1").set({
        brandId: "brandA",
        uid: "cust1",
        customerName: "سارة أحمد",
        stamps: opts.stamps ?? 2,
        totalStampsEver: 5,
        rewardsRedeemed: 0,
        lastStampAt: Timestamp.fromMillis(NOW.getTime() - (opts.lastStampDaysAgo ?? 3) * DAY),
        lastScanDate: "2026-12-12",
        joinedAt: Timestamp.fromMillis(NOW.getTime() - 60 * DAY),
        joinedBranchId: "b1",
      }),
    );
  }
  await Promise.all(writes);
}

const near = (input: object = {}, now = NOW): Promise<NearbyResult> =>
  nearBranchLogic(db, "cust1", { branchId: "b1", ...input }, sender, now);

beforeAll(() => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error("Run via: npm test (uses the Firestore emulator)");
  if (!getApps().length) initializeApp({ projectId: PROJECT });
  db = getFirestore();
});
beforeEach(async () => {
  sent.length = 0;
  await clear();
});

describe("templates", () => {
  test("fillTemplate fills known vars and leaves unknown ones", () => {
    expect(
      fillTemplate({ title: "وحشتنا يا {firstName} {x}", body: "{branchName}" }, {
        brandName: "A", branchName: "وسط البلد", firstName: "سارة", remaining: "2", rewardTitle: "r",
      }),
    ).toEqual({ title: "وحشتنا يا سارة {x}", body: "وسط البلد" });
  });

  test("pickTemplate: near reward (1..3 left) beats winback, then winback after 14 days", () => {
    const ago = (d: number) => Timestamp.fromMillis(NOW.getTime() - d * DAY);
    expect(pickTemplate({ stamps: 7, lastStampAt: ago(30) }, 10, NOW)).toBe("nearReward");
    expect(pickTemplate({ stamps: 9, lastStampAt: ago(1) }, 10, NOW)).toBe("nearReward");
    expect(pickTemplate({ stamps: 6, lastStampAt: ago(15) }, 10, NOW)).toBe("winback");
    expect(pickTemplate({ stamps: 6, lastStampAt: ago(13) }, 10, NOW)).toBe("normal");
    // المكافأة جاهزة (0 فاضل): مش "فاضلك 0 نقط"
    expect(pickTemplate({ stamps: 10, lastStampAt: ago(1) }, 10, NOW)).toBe("normal");
  });

  test("cairoDayStart is 00:00 Cairo", () => {
    expect(cairoDayStart(NOW).toISOString()).toBe("2026-12-14T22:00:00.000Z");
  });
});

describe("onNearBranch", () => {
  test("sends the normal template once a day, opens the branch menu", async () => {
    await seed();
    expect(await near()).toEqual({ sent: true, template: "normal" });
    expect(sent).toHaveLength(1);
    expect(sent[0].fids).toEqual(["fid1"]);
    expect(sent[0].msg.title).toBe("☕ إنت قريب من كافيه A!");
    expect(sent[0].msg.body).toContain("فرع وسط البلد");
    expect(sent[0].msg.data).toMatchObject({ type: "nearby", branchId: "b1", brandId: "brandA" });
    expect(sent[0].msg.channel).toBe("nearby");

    const log = (await db.doc("notificationLog/cust1_brandA_2026-12-15").get()).data();
    expect(log).toMatchObject({ uid: "cust1", brandId: "brandA", branchId: "b1", template: "normal" });

    expect(await near()).toEqual({ sent: false, reason: "ALREADY_NOTIFIED" });
    expect(sent).toHaveLength(1);
    // اليوم اللي بعده يتبعت تاني
    expect((await near({}, new Date(NOW.getTime() + DAY))).sent).toBe(true);
  });

  test("two branches entered at once → one notification", async () => {
    await seed();
    const results = await Promise.all([near(), near(), near()]);
    expect(results.filter((r) => r.sent)).toHaveLength(1);
    expect(sent).toHaveLength(1);
  });

  test("near reward and winback templates with filled vars", async () => {
    await seed({ stamps: 8 });
    await near();
    expect(sent[0].msg.title).toBe("فاضلك 2 نقط على مشروب مجاني ☕");

    await clear();
    sent.length = 0;
    await seed({ stamps: 4, lastStampDaysAgo: 20 });
    expect(await near()).toEqual({ sent: true, template: "winback" });
    expect(sent[0].msg.title).toBe("وحشتنا يا سارة 👋");
  });

  test("brand's own templates win over defaults", async () => {
    await seed({ templates: { ...DEFAULT_TEMPLATES, normal: { title: "{brandName} مستنيك", body: "عدّي على {branchName}" } } });
    await near();
    expect(sent[0].msg).toMatchObject({ title: "كافيه A مستنيك", body: "عدّي على وسط البلد" });
  });

  test("skips: opted out, no card, closed, too far", async () => {
    await seed({ optIn: false });
    expect(await near()).toEqual({ sent: false, reason: "NOT_OPTED_IN" });

    await clear();
    await seed({ card: false });
    expect(await near()).toEqual({ sent: false, reason: "NO_CARD" });

    await clear();
    await seed({ hours: { tue: { open: "14:00", close: "23:00" } } });
    expect(await near()).toEqual({ sent: false, reason: "BRANCH_CLOSED" });

    await clear();
    await seed();
    expect(await near({ lat: 30.1, lng: 31.3 })).toEqual({ sent: false, reason: "TOO_FAR" });
    expect((await near({ lat: 30.0450, lng: 31.2360 })).sent).toBe(true);
    expect(sent).toHaveLength(1);
  });

  test("skips when the customer scanned or ordered today (cancelled orders don't count)", async () => {
    await seed();
    await db.doc("cards/brandA_cust1").update({ lastScanDate: "2026-12-15" });
    expect(await near()).toEqual({ sent: false, reason: "VISITED_TODAY" });

    await clear();
    await seed();
    const order = (status: string, at: Date) =>
      db.collection("orders").add({ uid: "cust1", brandId: "brandA", status, createdAt: Timestamp.fromDate(at) });
    await order("cancelled", new Date(NOW.getTime() - 60 * 60 * 1000));
    await order("completed", new Date(NOW.getTime() - 2 * DAY)); // امبارح مايتحسبش
    expect((await near()).sent).toBe(true);

    await clear();
    await seed();
    await order("pending", new Date(NOW.getTime() - 60 * 60 * 1000));
    expect(await near()).toEqual({ sent: false, reason: "VISITED_TODAY" });
  });

  test("failed push frees the day so a later entry can retry", async () => {
    await seed();
    const res = await nearBranchLogic(db, "cust1", { branchId: "b1" }, async () => {
      throw new Error("FCM down");
    }, NOW);
    expect(res).toEqual({ sent: false, reason: "SEND_FAILED" });
    expect((await db.doc("notificationLog/cust1_brandA_2026-12-15").get()).exists).toBe(false);
    expect((await near()).sent).toBe(true);
  });
});
