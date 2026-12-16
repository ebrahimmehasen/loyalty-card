import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, GeoPoint, Timestamp, type Firestore } from "firebase-admin/firestore";

import { DELETED_NAME, DELETED_UID, DeleteAccountError, deleteAccountLogic } from "../src/account/deleteAccount";

const PROJECT = "demo-loyalty";
let db: Firestore;
let auth: Auth;
let removed: string[];
const deps = () => ({ auth, removeFiles: async (uid: string) => void removed.push(uid) });

async function clear() {
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: "DELETE" });
  await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/accounts`, { method: "DELETE" });
}

const now = Timestamp.now();

async function seed() {
  await auth.createUser({ uid: "cust1", phoneNumber: "+201001112222" });
  await auth.createUser({ uid: "cust2", phoneNumber: "+201003334444" });
  await db.doc("users/cust1").set({ name: "منى", phone: "+201001112222", role: "customer", fcmTokens: ["fid"] });
  await db.doc("users/cust2").set({ name: "كريم", phone: "+201003334444", role: "customer", fcmTokens: [] });
  for (const [id, uid, brandId] of [
    ["brandA_cust1", "cust1", "brandA"],
    ["brandB_cust1", "cust1", "brandB"],
    ["brandA_cust2", "cust2", "brandA"],
  ]) {
    await db.doc(`cards/${id}`).set({ brandId, uid, customerName: uid, customerPhone: "+20100", stamps: 3 });
  }
  await db.doc("stampEvents/e1").set({ cardId: "brandA_cust1", brandId: "brandA", uid: "cust1", branchId: "b1", type: "scan", points: 1, location: new GeoPoint(30, 31), createdAt: now });
  await db.doc("stampEvents/e2").set({ cardId: "brandA_cust2", brandId: "brandA", uid: "cust2", branchId: "b1", type: "scan", points: 1, createdAt: now });
  await db.doc("orders/o1").set({ uid: "cust1", brandId: "brandA", branchId: "b1", status: "completed", customerName: "منى", customerPhone: "+20100", customerPhotoUrl: "https://x/p.jpg", total: 50 });
  await db.doc("redeemCodes/c1").set({ uid: "cust1", cardId: "brandA_cust1" });
  await db.doc("notificationLog/cust1_brandA_2026-12-16").set({ uid: "cust1", brandId: "brandA" });
}

beforeAll(() => {
  if (!getApps().length) initializeApp({ projectId: PROJECT });
  db = getFirestore();
  auth = getAuth();
});

beforeEach(async () => {
  removed = [];
  await clear();
  await seed();
});

describe("deleteAccount", () => {
  test("بيمسح بيانات العميل وبيشيل اسمه من الطلبات والأختام", async () => {
    const r = await deleteAccountLogic(db, "cust1", { role: "customer" }, deps());
    expect(r).toMatchObject({ deleted: true, cards: 2, stampEvents: 1, orders: 1, redeemCodes: 1, notificationLog: 1 });

    expect((await db.doc("users/cust1").get()).exists).toBe(false);
    expect((await db.doc("cards/brandA_cust1").get()).exists).toBe(false);
    expect((await db.doc("cards/brandB_cust1").get()).exists).toBe(false);
    expect((await db.doc("redeemCodes/c1").get()).exists).toBe(false);
    expect((await db.doc("notificationLog/cust1_brandA_2026-12-16").get()).exists).toBe(false);

    const order = (await db.doc("orders/o1").get()).data()!;
    expect(order).toMatchObject({ uid: DELETED_UID, customerName: DELETED_NAME, total: 50, status: "completed" });
    expect(order.customerPhone).toBeUndefined();
    expect(order.customerPhotoUrl).toBeUndefined();

    const ev = (await db.doc("stampEvents/e1").get()).data()!;
    expect(ev).toMatchObject({ uid: DELETED_UID, cardId: DELETED_UID, brandId: "brandA", branchId: "b1", points: 1 });
    expect(ev.location).toBeUndefined();

    expect(removed).toEqual(["cust1"]);
    await expect(auth.getUser("cust1")).rejects.toMatchObject({ code: "auth/user-not-found" });
  });

  test("مابيلمسش عميل تاني", async () => {
    await deleteAccountLogic(db, "cust1", { role: "customer" }, deps());
    expect((await db.doc("users/cust2").get()).exists).toBe(true);
    expect((await db.doc("cards/brandA_cust2").get()).exists).toBe(true);
    expect((await db.doc("stampEvents/e2").get()).get("uid")).toBe("cust2");
    expect((await auth.getUser("cust2")).uid).toBe("cust2");
  });

  test("طلب مفتوح ← مرفوض ومفيش حاجة اتمسحت", async () => {
    await db.doc("orders/o2").set({ uid: "cust1", status: "accepted", customerName: "منى" });
    await expect(deleteAccountLogic(db, "cust1", { role: "customer" }, deps())).rejects.toMatchObject(new DeleteAccountError("OPEN_ORDERS"));
    expect((await db.doc("users/cust1").get()).exists).toBe(true);
    expect((await db.doc("cards/brandA_cust1").get()).exists).toBe(true);
    expect(removed).toEqual([]);
  });

  test("الطلب الملغي مايمنعش المسح", async () => {
    await db.doc("orders/o2").set({ uid: "cust1", status: "cancelled", customerName: "منى" });
    const r = await deleteAccountLogic(db, "cust1", { role: "customer" }, deps());
    expect(r.orders).toBe(2);
  });

  test("حسابات الموظفين مرفوضة", async () => {
    for (const role of ["branch_manager", "brand_owner", "super_admin"] as const) {
      await expect(deleteAccountLogic(db, "cust1", { role }, deps())).rejects.toMatchObject(new DeleteAccountError("STAFF_ACCOUNT"));
    }
    expect((await db.doc("users/cust1").get()).exists).toBe(true);
  });

  test("مرتين ورا بعض (الحساب اتمسح من الـ Auth قبل كده) مابيقعش", async () => {
    await deleteAccountLogic(db, "cust1", { role: "customer" }, deps());
    const r = await deleteAccountLogic(db, "cust1", { role: "customer" }, deps());
    expect(r).toMatchObject({ deleted: true, cards: 0, orders: 0 });
  });
});
