import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, Timestamp, type Firestore } from "firebase-admin/firestore";

import {
  AdminError,
  addManagerLogic,
  createBranchLogic,
  createBrandLogic,
  extendEnd,
  recordPaymentLogic,
  setBrandOwnerLogic,
} from "../src/admin/admin";
import { cairoDaysBetween, checkSubscriptionsLogic, subscriptionState } from "../src/admin/subscriptions";
import { geohash } from "../src/lib/geo";

const PROJECT = "demo-loyalty";
const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date("2026-12-15T10:00:00Z");
let db: Firestore;
let auth: Auth;

async function clear() {
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: "DELETE" });
  await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/accounts`, { method: "DELETE" });
}

const expectCode = async (p: Promise<unknown>, code: string) => {
  await expect(p).rejects.toBeInstanceOf(AdminError);
  await expect(p).rejects.toMatchObject({ code });
};

beforeAll(() => {
  if (!getApps().length) initializeApp({ projectId: PROJECT });
  db = getFirestore();
  auth = getAuth();
});
beforeEach(clear);

const brandInput = {
  name: "كافيه جديد",
  primaryColor: "#123456",
  accentColor: "#ABCDEF",
  stampsRequired: 8,
  rewardTitle: "قهوة ببلاش",
  owner: { email: "Owner@New.Test", name: "صاحب المكان" },
};

describe("helpers", () => {
  test("geohash matches the reference example (57.64911, 10.40744)", () => {
    expect(geohash(57.64911, 10.40744, 11)).toBe("u4pruydqqvj");
  });
  test("extendEnd adds months from the later of end or now", () => {
    const future = new Date("2027-01-10T00:00:00Z");
    expect(extendEnd(future, 1, NOW).to.toISOString()).toBe("2027-02-10T00:00:00.000Z");
    const past = new Date("2026-11-01T00:00:00Z");
    expect(extendEnd(past, 2, NOW).from).toEqual(NOW);
    expect(extendEnd(past, 2, NOW).to.toISOString()).toBe("2027-02-15T10:00:00.000Z");
  });
  test("cairoDaysBetween counts calendar days in Cairo", () => {
    // 23:30 Cairo on the 15th vs 00:30 Cairo on the 16th = 1 day apart
    expect(cairoDaysBetween(new Date("2026-12-15T21:30:00Z"), new Date("2026-12-15T22:30:00Z"))).toBe(1);
    expect(cairoDaysBetween(NOW, new Date(NOW.getTime() + 7 * DAY))).toBe(7);
  });
  test("subscriptionState", () => {
    const sub = (days: number, grace = 3) => ({ plan: "b", paid: true, startDate: Timestamp.fromDate(NOW), endDate: Timestamp.fromMillis(NOW.getTime() + days * DAY), graceDays: grace });
    expect(subscriptionState(sub(30), NOW)).toBe("active");
    expect(subscriptionState(sub(5), NOW)).toBe("expiring");
    expect(subscriptionState(sub(-1), NOW)).toBe("grace");
    expect(subscriptionState(sub(-5), NOW)).toBe("expired");
    expect(subscriptionState(undefined, NOW)).toBe("expired");
  });
});

describe("create brand + owner", () => {
  test("creates the brand, an owner account with claims, and a setup link", async () => {
    const r = await createBrandLogic(auth, db, brandInput);
    const brand = (await db.doc(`brands/${r.brandId}`).get()).data()!;
    expect(brand.name).toBe("كافيه جديد");
    expect(brand.theme).toMatchObject({ primaryColor: "#123456", cardBackground: "#123456", stampIcon: "cup" });
    expect(brand.reward).toEqual({ stampsRequired: 8, rewardTitle: "قهوة ببلاش" });
    expect(Object.keys(brand.notificationTemplates).sort()).toEqual(["nearReward", "normal", "winback"]);
    expect(brand.ownerId).toBe(r.owner.uid);

    expect(r.owner).toMatchObject({ email: "owner@new.test", created: true });
    expect(r.owner.setupLink).toContain("oobCode=");
    const user = await auth.getUser(r.owner.uid);
    expect(user.customClaims).toEqual({ role: "brand_owner", brandIds: [r.brandId] });
    expect((await db.doc(`users/${r.owner.uid}`).get()).data()).toMatchObject({ email: "owner@new.test", role: "brand_owner" });
  });

  test("an existing owner gets the second brand added, no new link", async () => {
    const a = await createBrandLogic(auth, db, brandInput);
    const b = await createBrandLogic(auth, db, { ...brandInput, name: "براند تاني" });
    expect(b.owner).toMatchObject({ uid: a.owner.uid, created: false });
    expect(b.owner.setupLink).toBeUndefined();
    expect((await auth.getUser(a.owner.uid)).customClaims?.brandIds).toEqual([a.brandId, b.brandId]);
  });

  test("won't turn an admin or a manager into an owner", async () => {
    const adm = await auth.createUser({ email: "admin@x.test" });
    await auth.setCustomUserClaims(adm.uid, { role: "super_admin" });
    await expectCode(createBrandLogic(auth, db, { ...brandInput, owner: { email: "admin@x.test", name: "x" } }), "ROLE_CONFLICT");
  });

  test("rejects bad input", async () => {
    await expectCode(createBrandLogic(auth, db, { ...brandInput, primaryColor: "red" }), "INVALID_INPUT");
    await expectCode(createBrandLogic(auth, db, { ...brandInput, stampsRequired: 2 }), "INVALID_INPUT");
    await expectCode(createBrandLogic(auth, db, { ...brandInput, owner: { email: "nope", name: "x" } }), "INVALID_INPUT");
  });

  test("set a new owner for an existing brand", async () => {
    const r = await createBrandLogic(auth, db, brandInput);
    const o = await setBrandOwnerLogic(auth, db, { brandId: r.brandId, owner: { email: "new@owner.test", name: "جديد" } });
    expect((await db.doc(`brands/${r.brandId}`).get()).get("ownerId")).toBe(o.owner.uid);
    await expectCode(setBrandOwnerLogic(auth, db, { brandId: "missing", owner: { email: "a@b.cd", name: "x" } }), "BRAND_NOT_FOUND");
  });
});

describe("create branch", () => {
  test("branch + private doc + first payment + manager", async () => {
    const { brandId } = await createBrandLogic(auth, db, brandInput);
    const r = await createBranchLogic(
      auth,
      db,
      { brandId, name: "مدينة نصر", address: "عباس العقاد", lat: 30.06, lng: 31.33, months: 3, amount: 1500, manager: { email: "m@n.test", name: "مدير" } },
      "admin1",
      NOW,
    );
    const branch = (await db.doc(`branches/${r.branchId}`).get()).data()!;
    expect(branch).toMatchObject({ brandId, name: "مدينة نصر", isActive: true, radiusMeters: 300 });
    expect(branch.geohash).toHaveLength(9);
    const priv = (await db.doc(`branchPrivate/${r.branchId}`).get()).data()!;
    expect(priv.qrToken).toMatch(/^[A-Za-z0-9_-]{20,}$/);
    expect(priv.subscription.paid).toBe(true);
    expect(priv.subscription.graceDays).toBe(3);
    expect(priv.subscription.endDate.toDate().toISOString()).toBe("2027-03-15T10:00:00.000Z");
    const pays = await db.collection(`branchPrivate/${r.branchId}/payments`).get();
    expect(pays.size).toBe(1);
    expect(pays.docs[0].data()).toMatchObject({ amount: 1500, months: 3, recordedBy: "admin1" });
    expect((await auth.getUser(r.manager!.uid)).customClaims).toEqual({ role: "branch_manager", brandIds: [brandId], branchIds: [r.branchId] });
  });

  test("trial branch: no payment, unpaid", async () => {
    const { brandId } = await createBrandLogic(auth, db, brandInput);
    const r = await createBranchLogic(auth, db, { brandId, name: "تجربة", address: "x", lat: 30, lng: 31, months: 1 }, "admin1", NOW);
    expect((await db.doc(`branchPrivate/${r.branchId}`).get()).get("subscription.paid")).toBe(false);
    expect((await db.collection(`branchPrivate/${r.branchId}/payments`).get()).size).toBe(0);
  });

  test("a manager added later keeps their other branch", async () => {
    const { brandId } = await createBrandLogic(auth, db, brandInput);
    const b1 = await createBranchLogic(auth, db, { brandId, name: "1", address: "x", lat: 30, lng: 31, months: 1, manager: { email: "m@n.test", name: "م" } }, "a", NOW);
    const b2 = await createBranchLogic(auth, db, { brandId, name: "2", address: "x", lat: 30, lng: 31, months: 1 }, "a", NOW);
    await addManagerLogic(auth, db, { branchId: b2.branchId, manager: { email: "m@n.test", name: "م" } });
    expect((await auth.getUser(b1.manager!.uid)).customClaims?.branchIds).toEqual([b1.branchId, b2.branchId]);
  });

  test("rejects a missing brand or bad location", async () => {
    await expectCode(createBranchLogic(auth, db, { brandId: "nope", name: "x", address: "x", lat: 30, lng: 31, months: 1 }, "a", NOW), "BRAND_NOT_FOUND");
    const { brandId } = await createBrandLogic(auth, db, brandInput);
    await expectCode(createBranchLogic(auth, db, { brandId, name: "x", address: "x", lat: 300, lng: 31, months: 1 }, "a", NOW), "INVALID_INPUT");
    await expectCode(createBranchLogic(auth, db, { brandId, name: "x", address: "x", lat: 30, lng: 31, months: 0 }, "a", NOW), "INVALID_INPUT");
  });
});

// ---------------------------------------------------------------------------

async function seedBranch(id: string, endInDays: number, opts: { grace?: number; active?: boolean; suspended?: boolean } = {}) {
  await db.doc(`brands/brandA`).set({ name: "كافيه A", ownerId: "ownerA", reward: { stampsRequired: 10, rewardTitle: "x" } });
  await db.doc(`users/ownerA`).set({ name: "صاحب", email: "owner@a.test", role: "brand_owner" });
  await db.doc(`branches/${id}`).set({
    brandId: "brandA", name: `فرع ${id}`, isActive: opts.active ?? true,
    ...(opts.suspended ? { suspendedForSubscription: true } : {}),
  });
  await db.doc(`branchPrivate/${id}`).set({
    brandId: "brandA", qrToken: id,
    subscription: { plan: "basic", paid: true, startDate: Timestamp.fromDate(NOW), endDate: Timestamp.fromMillis(NOW.getTime() + endInDays * DAY), graceDays: opts.grace ?? 3 },
  });
}

describe("daily subscription check", () => {
  test("reminds at 7, 3, 1 days left — once each, with an email to the owner", async () => {
    await seedBranch("b7", 7);
    await seedBranch("b3", 3);
    await seedBranch("b5", 5);
    const r = await checkSubscriptionsLogic(db, NOW, async () => "owner@a.test");
    expect(r).toEqual({ reminders: 2, suspended: 0, emails: 2 });
    const alerts = await db.collection("adminAlerts").get();
    expect(alerts.docs.map((d) => [d.get("branchId"), d.get("daysLeft"), d.get("type")]).sort()).toEqual([
      ["b3", 3, "expiring"],
      ["b7", 7, "expiring"],
    ]);
    const mail = await db.collection("mail").get();
    expect(mail.docs[0].data()).toMatchObject({ to: "owner@a.test" });
    expect(mail.docs[0].get("message.subject")).toContain("فرع");

    // الـ Scheduler اتكرر نفس اليوم: مفيش تكرار
    expect(await checkSubscriptionsLogic(db, NOW, async () => "owner@a.test")).toEqual({ reminders: 0, suspended: 0, emails: 0 });
  });

  test("finds the owner email from the users doc by default", async () => {
    await seedBranch("b1", 1);
    await checkSubscriptionsLogic(db, NOW);
    expect((await db.collection("mail").get()).docs[0].get("to")).toBe("owner@a.test");
  });

  test("during grace: unpaid but still active; after grace: suspended", async () => {
    await seedBranch("grace", -2, { grace: 3 });
    await seedBranch("over", -4, { grace: 3 });
    const r = await checkSubscriptionsLogic(db, NOW, async () => undefined);
    expect(r.suspended).toBe(1);
    expect((await db.doc("branches/grace").get()).get("isActive")).toBe(true);
    expect((await db.doc("branchPrivate/grace").get()).get("subscription.paid")).toBe(false);
    expect((await db.doc("branches/over").get()).data()).toMatchObject({ isActive: false, suspendedForSubscription: true });
    expect((await db.doc(`adminAlerts/suspended_over_${"2026-12-11"}`).get()).get("type")).toBe("suspended");
  });

  test("a branch the admin stopped by hand stays stopped and isn't re-alerted", async () => {
    await seedBranch("manual", -10, { active: false });
    expect((await checkSubscriptionsLogic(db, NOW, async () => undefined)).suspended).toBe(0);
  });
});

describe("record payment", () => {
  test("extends from the old end date and resolves alerts", async () => {
    await seedBranch("b3", 3);
    await checkSubscriptionsLogic(db, NOW, async () => undefined);
    const r = await recordPaymentLogic(db, { branchId: "b3", amount: 600, months: 1, note: "كاش" }, "admin1", NOW);
    expect(new Date(r.endDate).toISOString()).toBe("2027-01-18T10:00:00.000Z");
    expect(r.reactivated).toBe(false);
    const sub = (await db.doc("branchPrivate/b3").get()).get("subscription");
    expect(sub.paid).toBe(true);
    expect(sub.lastPaymentAt.toDate()).toEqual(NOW);
    expect((await db.collection("adminAlerts").where("resolved", "==", false).get()).size).toBe(0);
    const pay = (await db.collection("branchPrivate/b3/payments").get()).docs[0].data();
    expect(pay).toMatchObject({ amount: 600, months: 1, note: "كاش", recordedBy: "admin1" });
  });

  test("a suspended branch comes back on; one stopped by hand doesn't", async () => {
    await seedBranch("sus", -10, { active: false, suspended: true });
    await seedBranch("hand", -10, { active: false });
    const a = await recordPaymentLogic(db, { branchId: "sus", amount: 600, months: 1 }, "admin1", NOW);
    const b = await recordPaymentLogic(db, { branchId: "hand", amount: 600, months: 1 }, "admin1", NOW);
    expect(a.reactivated).toBe(true);
    expect(b.reactivated).toBe(false);
    expect((await db.doc("branches/sus").get()).data()).toEqual({ brandId: "brandA", name: "فرع sus", isActive: true });
    expect((await db.doc("branches/hand").get()).get("isActive")).toBe(false);
    // اتدفع بعد ما خلص: المدة بتبدأ من النهارده
    expect(new Date(a.endDate).toISOString()).toBe("2027-01-15T10:00:00.000Z");
  });

  test("rejects bad input", async () => {
    await seedBranch("b", 30);
    await expectCode(recordPaymentLogic(db, { branchId: "b", amount: 0, months: 1 }, "a", NOW), "INVALID_INPUT");
    await expectCode(recordPaymentLogic(db, { branchId: "b", amount: 10, months: 25 }, "a", NOW), "INVALID_INPUT");
    await expectCode(recordPaymentLogic(db, { branchId: "nope", amount: 10, months: 1 }, "a", NOW), "BRANCH_NOT_FOUND");
  });
});
