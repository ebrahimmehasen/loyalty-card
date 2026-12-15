import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore, GeoPoint, Timestamp, type Firestore } from "firebase-admin/firestore";

import {
  canStaffBranch,
  createRedeemCodeLogic,
  parseRedeemInput,
  REDEEM_CODE_TTL_MS,
  REDEEM_QR_PREFIX,
  RedeemError,
  redeemRewardLogic,
  type RedeemErrorCode,
} from "../src/reward/redeem";
import type { AuthClaims } from "../src/models";

const PROJECT = "demo-loyalty";
let db: Firestore;

const CARD = "brandA_cust1";
const owner: AuthClaims = { role: "brand_owner", brandIds: ["brandA"] };
const managerA1: AuthClaims = { role: "branch_manager", brandIds: ["brandA"], branchIds: ["branchA1"] };
const managerA2: AuthClaims = { role: "branch_manager", brandIds: ["brandA"], branchIds: ["branchA2"] };
const ownerB: AuthClaims = { role: "brand_owner", brandIds: ["brandB"] };
const customer: AuthClaims = { role: "customer" };

async function clear() {
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, {
    method: "DELETE",
  });
}

const branch = (brandId: string, name: string) => ({
  brandId,
  name,
  address: "",
  location: new GeoPoint(30, 31),
  geohash: "",
  radiusMeters: 100,
  openingHours: {},
  isActive: true,
});

async function seed(stamps: number) {
  await Promise.all([
    db.doc("brands/brandA").set({
      name: "كافيه A",
      theme: { primaryColor: "#6B4226", accentColor: "#E8A33D", cardBackground: "#6B4226", stampIcon: "cup" },
      reward: { stampsRequired: 3, rewardTitle: "مشروب مجاني" },
      ownerId: "ownerA",
    }),
    db.doc("brands/brandB").set({ name: "B", theme: {}, reward: { stampsRequired: 5, rewardTitle: "x" }, ownerId: "ownerB" }),
    db.doc("branches/branchA1").set(branch("brandA", "وسط البلد")),
    db.doc("branches/branchA2").set(branch("brandA", "الزمالك")),
    db.doc("branches/branchB1").set(branch("brandB", "B1")),
    db.doc(`cards/${CARD}`).set({
      brandId: "brandA",
      uid: "cust1",
      customerName: "أحمد",
      stamps,
      totalStampsEver: stamps,
      rewardsRedeemed: 0,
      joinedAt: Timestamp.now(),
      joinedBranchId: "branchA1",
    }),
  ]);
}

async function expectRedeemError(p: Promise<unknown>, code: RedeemErrorCode) {
  await expect(p).rejects.toSatisfy((e: unknown) => e instanceof RedeemError && e.code === code);
}

beforeAll(() => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error("Run via: npm test (uses the Firestore emulator)");
  if (!getApps().length) initializeApp({ projectId: PROJECT });
  db = getFirestore();
});

beforeEach(clear);

describe("createRedeemCode", () => {
  test("creates a 2-minute single-use code for a full card", async () => {
    await seed(3);
    const now = new Date();
    const res = await createRedeemCodeLogic(db, "cust1", { cardId: CARD }, now);
    expect(res.qr).toBe(REDEEM_QR_PREFIX + res.code);
    expect(res.code).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(res.expiresAt).toBe(now.getTime() + REDEEM_CODE_TTL_MS);
    const doc = (await db.doc(`redeemCodes/${res.code}`).get()).data()!;
    expect(doc).toMatchObject({ cardId: CARD, brandId: "brandA", uid: "cust1" });
    expect(doc.usedAt).toBeUndefined();
  });

  test("refuses when stamps are not enough", async () => {
    await seed(2);
    await expectRedeemError(createRedeemCodeLogic(db, "cust1", { cardId: CARD }), "NOT_ENOUGH_STAMPS");
  });

  test("someone else's card looks like it doesn't exist", async () => {
    await seed(3);
    await expectRedeemError(createRedeemCodeLogic(db, "cust2", { cardId: CARD }), "CARD_NOT_FOUND");
    await expectRedeemError(createRedeemCodeLogic(db, "cust1", { cardId: "nope" }), "CARD_NOT_FOUND");
    await expectRedeemError(createRedeemCodeLogic(db, "cust1", { cardId: "a/b" }), "INVALID_INPUT");
    await expectRedeemError(createRedeemCodeLogic(db, "cust1", {}), "INVALID_INPUT");
  });
});

describe("redeemReward", () => {
  async function freshCode(stamps = 3, now = new Date()) {
    await seed(stamps);
    return createRedeemCodeLogic(db, "cust1", { cardId: CARD }, now);
  }

  test("manager redeems: stamps minus required, counter up, code used, event logged", async () => {
    const { qr } = await freshCode(4); // ختم زيادة
    const res = await redeemRewardLogic(db, "mgr1", managerA1, { code: qr, branchId: "branchA1" });
    expect(res).toMatchObject({ cardId: CARD, customerName: "أحمد", rewardTitle: "مشروب مجاني", stampsLeft: 1, rewardsRedeemed: 1 });

    const card = (await db.doc(`cards/${CARD}`).get()).data()!;
    expect(card.stamps).toBe(1);
    expect(card.totalStampsEver).toBe(4); // الإجمالي مبيقلش
    expect(card.rewardsRedeemed).toBe(1);
    expect(card.lastRedeemedAt).toBeDefined();

    const events = await db.collection("stampEvents").where("cardId", "==", CARD).get();
    expect(events.size).toBe(1);
    expect(events.docs[0].data()).toMatchObject({ type: "redeem", points: -3, branchId: "branchA1", branchName: "وسط البلد", redeemedBy: "mgr1" });
  });

  test("accepts the bare code as well as the QR text", async () => {
    const { code } = await freshCode();
    await expect(redeemRewardLogic(db, "o", owner, { code, branchId: "branchA2" })).resolves.toMatchObject({ stampsLeft: 0 });
  });

  test("a code works only once", async () => {
    const { qr } = await freshCode(6);
    await redeemRewardLogic(db, "mgr1", managerA1, { code: qr, branchId: "branchA1" });
    await expectRedeemError(redeemRewardLogic(db, "mgr1", managerA1, { code: qr, branchId: "branchA1" }), "CODE_USED");
    expect((await db.doc(`cards/${CARD}`).get()).data()!.stamps).toBe(3);
  });

  test("two cashiers scanning the same code at once: only one wins", async () => {
    const { qr } = await freshCode(6);
    const results = await Promise.allSettled([
      redeemRewardLogic(db, "mgr1", managerA1, { code: qr, branchId: "branchA1" }),
      redeemRewardLogic(db, "o", owner, { code: qr, branchId: "branchA1" }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await db.doc(`cards/${CARD}`).get()).data()!.rewardsRedeemed).toBe(1);
  });

  test("expires after 2 minutes", async () => {
    const created = new Date(Date.now() - REDEEM_CODE_TTL_MS - 1000);
    const { qr } = await freshCode(3, created);
    await expectRedeemError(redeemRewardLogic(db, "mgr1", managerA1, { code: qr, branchId: "branchA1" }), "CODE_EXPIRED");
  });

  test("still valid just before 2 minutes", async () => {
    const created = new Date(Date.now() - REDEEM_CODE_TTL_MS + 5000);
    const { qr } = await freshCode(3, created);
    await expect(redeemRewardLogic(db, "mgr1", managerA1, { code: qr, branchId: "branchA1" })).resolves.toBeDefined();
  });

  test("staff of another branch, another brand, or a customer can't redeem", async () => {
    const { qr } = await freshCode();
    await expectRedeemError(redeemRewardLogic(db, "m2", managerA2, { code: qr, branchId: "branchA1" }), "PERMISSION_DENIED");
    await expectRedeemError(redeemRewardLogic(db, "c", customer, { code: qr, branchId: "branchA1" }), "PERMISSION_DENIED");
    await expectRedeemError(redeemRewardLogic(db, "oB", ownerB, { code: qr, branchId: "branchA1" }), "PERMISSION_DENIED");
    await expectRedeemError(redeemRewardLogic(db, "oB", ownerB, { code: qr, branchId: "nope" }), "PERMISSION_DENIED");
    // صاحب براند تاني من فرعه هو: الكود مش بتاع البراند ده
    await expectRedeemError(redeemRewardLogic(db, "oB", ownerB, { code: qr, branchId: "branchB1" }), "WRONG_BRAND");
    expect((await db.doc(`cards/${CARD}`).get()).data()!.stamps).toBe(3);
  });

  test("re-checks stamps at redeem time", async () => {
    const { qr } = await freshCode(3);
    await db.doc(`cards/${CARD}`).update({ stamps: 1 });
    await expectRedeemError(redeemRewardLogic(db, "mgr1", managerA1, { code: qr, branchId: "branchA1" }), "NOT_ENOUGH_STAMPS");
  });

  test("unknown or malformed codes", async () => {
    await seed(3);
    await expectRedeemError(redeemRewardLogic(db, "o", owner, { code: "LCR1:AAAAAAAAAAAAAAAAAAAAAA", branchId: "branchA1" }), "INVALID_CODE");
    await expectRedeemError(redeemRewardLogic(db, "o", owner, { code: "short", branchId: "branchA1" }), "INVALID_CODE");
    await expectRedeemError(redeemRewardLogic(db, "o", owner, { code: "../../x/yyyyyyyyyyyyyyyy", branchId: "branchA1" }), "INVALID_CODE");
  });
});

describe("helpers", () => {
  test("parseRedeemInput", () => {
    expect(parseRedeemInput({ code: " LCR1:abcdefghijklmnopqrstuv ", branchId: "b" })).toEqual({ code: "abcdefghijklmnopqrstuv", branchId: "b" });
    expect(() => parseRedeemInput({ code: "abcdefghijklmnopqrstuv" })).toThrow(RedeemError);
  });

  test("canStaffBranch mirrors the rules", () => {
    expect(canStaffBranch({ role: "super_admin" }, "x", "y")).toBe(true);
    expect(canStaffBranch(owner, "any", "brandA")).toBe(true);
    expect(canStaffBranch(owner, "any", "brandB")).toBe(false);
    expect(canStaffBranch(managerA1, "branchA1", "brandA")).toBe(true);
    expect(canStaffBranch(managerA1, "branchA2", "brandA")).toBe(false);
    expect(canStaffBranch({ role: "branch_manager", branchIds: ["branchA1"], brandIds: ["brandB"] }, "branchA1", "brandA")).toBe(false);
    expect(canStaffBranch(customer, "branchA1", "brandA")).toBe(false);
    expect(canStaffBranch({}, "branchA1", "brandA")).toBe(false);
  });
});
