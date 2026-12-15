import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore, GeoPoint, Timestamp, type Firestore } from "firebase-admin/firestore";

import { stampCardLogic, StampError, parseInput, isSubscriptionActive, type StampErrorCode } from "../src/stamp/stampCard";
import { cairoDate } from "../src/lib/time";
import { distanceMeters } from "../src/lib/geo";

const PROJECT = "demo-loyalty";
let db: Firestore;

// فرع في وسط القاهرة
const BRANCH = { lat: 30.0444, lng: 31.2357 };
const DAY = 24 * 60 * 60 * 1000;

async function clear() {
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, {
    method: "DELETE",
  });
}

async function seed(opts: { isActive?: boolean; endInDays?: number; graceDays?: number } = {}) {
  const now = Date.now();
  await Promise.all([
    db.doc("brands/brandA").set({
      name: "كافيه A",
      theme: { primaryColor: "#6B4226", accentColor: "#E8A33D", cardBackground: "#6B4226", stampIcon: "cup" },
      reward: { stampsRequired: 3, rewardTitle: "مشروب مجاني" },
      ownerId: "ownerA",
    }),
    db.doc("branches/branchA1").set({
      brandId: "brandA",
      name: "فرع وسط البلد",
      address: "",
      location: new GeoPoint(BRANCH.lat, BRANCH.lng),
      geohash: "",
      radiusMeters: 100,
      openingHours: {},
      isActive: opts.isActive ?? true,
    }),
    db.doc("branches/branchA2").set({
      brandId: "brandA",
      name: "فرع الزمالك",
      address: "",
      location: new GeoPoint(30.0626, 31.2197),
      geohash: "",
      radiusMeters: 300,
      openingHours: {},
      isActive: true,
    }),
    db.doc("branchPrivate/branchA1").set({
      brandId: "brandA",
      qrToken: "tokA1",
      subscription: {
        plan: "basic",
        paid: true,
        startDate: Timestamp.fromMillis(now - 30 * DAY),
        endDate: Timestamp.fromMillis(now + (opts.endInDays ?? 30) * DAY),
        graceDays: opts.graceDays ?? 0,
      },
    }),
    db.doc("branchPrivate/branchA2").set({
      brandId: "brandA",
      qrToken: "tokA2",
      subscription: { plan: "basic", paid: true, endDate: Timestamp.fromMillis(now + 30 * DAY) },
    }),
    db.doc("users/cust1").set({ name: "أحمد محمود", phone: "+201000000001", role: "customer", fcmTokens: [], notificationsOptIn: true }),
  ]);
}

async function expectStampError(p: Promise<unknown>, code: StampErrorCode) {
  await expect(p).rejects.toSatisfy((e: unknown) => e instanceof StampError && e.code === code);
}

const atBranch = { qrToken: "tokA1", lat: BRANCH.lat, lng: BRANCH.lng };

beforeAll(() => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error("Run via: npm test (uses the Firestore emulator)");
  if (!getApps().length) initializeApp({ projectId: PROJECT });
  db = getFirestore();
});

beforeEach(async () => {
  await clear();
});

describe("stampCard", () => {
  test("first scan creates the card with joinedBranchId", async () => {
    await seed();
    const r = await stampCardLogic(db, "cust1", atBranch);
    expect(r).toMatchObject({ stamps: 1, isNewCard: true, rewardUnlocked: false, stampsRequired: 3, branchName: "فرع وسط البلد" });

    const card = (await db.doc("cards/brandA_cust1").get()).data()!;
    expect(card).toMatchObject({
      brandId: "brandA",
      uid: "cust1",
      customerName: "أحمد محمود",
      stamps: 1,
      totalStampsEver: 1,
      rewardsRedeemed: 0,
      joinedBranchId: "branchA1",
      lastVisitBranchId: "branchA1",
      lastScanDate: cairoDate(),
    });

    const events = await db.collection("stampEvents").where("cardId", "==", "brandA_cust1").get();
    expect(events.size).toBe(1);
    expect(events.docs[0].data()).toMatchObject({ type: "scan", points: 1, branchId: "branchA1", brandId: "brandA", uid: "cust1" });
  });

  test("second scan the same day → ALREADY_TODAY (even from another branch of the brand)", async () => {
    await seed();
    await stampCardLogic(db, "cust1", atBranch);
    await expectStampError(stampCardLogic(db, "cust1", atBranch), "ALREADY_TODAY");
    await expectStampError(
      stampCardLogic(db, "cust1", { qrToken: "tokA2", lat: 30.0626, lng: 31.2197 }),
      "ALREADY_TODAY"
    );
    const card = (await db.doc("cards/brandA_cust1").get()).data()!;
    expect(card.stamps).toBe(1);
  });

  test("next day (Cairo time) is allowed and keeps joinedBranchId", async () => {
    await seed();
    const day1 = new Date("2026-12-14T20:00:00Z"); // 22:00 القاهرة
    const day2 = new Date("2026-12-14T22:30:00Z"); // 00:30 القاهرة اليوم اللي بعده
    expect(cairoDate(day1)).not.toBe(cairoDate(day2));
    // الاشتراك لازم يكون ساري في التواريخ دي
    await db.doc("branchPrivate/branchA1").update({ "subscription.endDate": Timestamp.fromDate(new Date("2027-12-31")) });
    await db.doc("branchPrivate/branchA2").update({ "subscription.endDate": Timestamp.fromDate(new Date("2027-12-31")) });

    await stampCardLogic(db, "cust1", atBranch, day1);
    const r = await stampCardLogic(db, "cust1", { qrToken: "tokA2", lat: 30.0626, lng: 31.2197 }, day2);
    expect(r.stamps).toBe(2);
    const card = (await db.doc("cards/brandA_cust1").get()).data()!;
    expect(card.joinedBranchId).toBe("branchA1");
    expect(card.lastVisitBranchId).toBe("branchA2");
  });

  test("rewardUnlocked when stamps reach stampsRequired", async () => {
    await seed();
    await db.doc("cards/brandA_cust1").set({
      brandId: "brandA", uid: "cust1", customerName: "أحمد", stamps: 2, totalStampsEver: 2, rewardsRedeemed: 0,
      lastScanDate: "2000-01-01", joinedAt: Timestamp.now(), joinedBranchId: "branchA1",
    });
    const r = await stampCardLogic(db, "cust1", atBranch);
    expect(r).toMatchObject({ stamps: 3, rewardUnlocked: true, isNewCard: false });
  });

  test("TOO_FAR outside radius + 50m, OK just inside it", async () => {
    await seed();
    // ~200م شمال الفرع (النطاق 100 + 50)
    const far = { ...atBranch, lat: BRANCH.lat + 0.0018 };
    expect(distanceMeters(far.lat, far.lng, BRANCH.lat, BRANCH.lng)).toBeGreaterThan(150);
    await expectStampError(stampCardLogic(db, "cust1", far), "TOO_FAR");

    // ~140م
    const near = { ...atBranch, lat: BRANCH.lat + 0.00125 };
    expect(distanceMeters(near.lat, near.lng, BRANCH.lat, BRANCH.lng)).toBeLessThan(150);
    await expect(stampCardLogic(db, "cust1", near)).resolves.toMatchObject({ stamps: 1 });
  });

  test("TOO_FAR returns distance details", async () => {
    await seed();
    try {
      await stampCardLogic(db, "cust1", { ...atBranch, lat: BRANCH.lat + 0.01 });
      expect.unreachable();
    } catch (e) {
      expect((e as StampError).details).toMatchObject({ allowedMeters: 150, branchName: "فرع وسط البلد" });
    }
  });

  test("BRANCH_INACTIVE when isActive=false", async () => {
    await seed({ isActive: false });
    await expectStampError(stampCardLogic(db, "cust1", atBranch), "BRANCH_INACTIVE");
  });

  test("BRANCH_INACTIVE when subscription ended (no grace)", async () => {
    await seed({ endInDays: -1 });
    await expectStampError(stampCardLogic(db, "cust1", atBranch), "BRANCH_INACTIVE");
  });

  test("grace period keeps the branch working", async () => {
    await seed({ endInDays: -2, graceDays: 5 });
    await expect(stampCardLogic(db, "cust1", atBranch)).resolves.toMatchObject({ stamps: 1 });
  });

  test("INVALID_QR for unknown token", async () => {
    await seed();
    await expectStampError(stampCardLogic(db, "cust1", { ...atBranch, qrToken: "nope" }), "INVALID_QR");
  });

  test("PROFILE_REQUIRED when user doc is missing", async () => {
    await seed();
    await expectStampError(stampCardLogic(db, "ghost", atBranch), "PROFILE_REQUIRED");
  });

  test("concurrent double scan only stamps once", async () => {
    await seed();
    const results = await Promise.allSettled([
      stampCardLogic(db, "cust1", atBranch),
      stampCardLogic(db, "cust1", atBranch),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const card = (await db.doc("cards/brandA_cust1").get()).data()!;
    expect(card.stamps).toBe(1);
    const events = await db.collection("stampEvents").get();
    expect(events.size).toBe(1);
  });
});

describe("parseInput", () => {
  test("rejects bad input", () => {
    expect(() => parseInput({})).toThrow(StampError);
    expect(() => parseInput({ qrToken: "a/b", lat: 1, lng: 1 })).toThrow("INVALID_QR");
    expect(() => parseInput({ qrToken: "ok", lat: 200, lng: 1 })).toThrow("INVALID_INPUT");
    expect(() => parseInput({ qrToken: "ok", lat: "30", lng: 31 })).toThrow("INVALID_INPUT");
    expect(parseInput({ qrToken: " tokA1 ", lat: 30, lng: 31 })).toEqual({ qrToken: "tokA1", lat: 30, lng: 31 });
  });
});

describe("isSubscriptionActive", () => {
  const now = new Date("2026-12-15T12:00:00Z");
  test("handles missing / future / past / grace", () => {
    expect(isSubscriptionActive(undefined, now)).toBe(false);
    const sub = (endIso: string, graceDays?: number) =>
      ({ plan: "x", paid: true, startDate: Timestamp.now(), endDate: Timestamp.fromDate(new Date(endIso)), graceDays });
    expect(isSubscriptionActive(sub("2026-12-20"), now)).toBe(true);
    expect(isSubscriptionActive(sub("2026-12-10"), now)).toBe(false);
    expect(isSubscriptionActive(sub("2026-12-10", 7), now)).toBe(true);
  });
});
