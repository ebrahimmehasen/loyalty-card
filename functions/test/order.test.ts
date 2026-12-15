import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore, GeoPoint, Timestamp, type Firestore } from "firebase-admin/firestore";

import { createOrderLogic, OrderError, parseOrderInput, MAX_OPEN_ORDERS, type OrderErrorCode } from "../src/order/createOrder";
import { handleOrderUpdate, orderPush, ORDER_POINTS, type PushMessage, type PushSender } from "../src/order/onOrderUpdated";
import { isOpenAt, cairoClock } from "../src/lib/time";
import type { Order } from "../src/models";

const PROJECT = "demo-loyalty";
const DAY = 24 * 60 * 60 * 1000;
let db: Firestore;

async function clear() {
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, {
    method: "DELETE",
  });
}

async function seed(opts: { isActive?: boolean; hours?: object } = {}) {
  const now = Date.now();
  await Promise.all([
    db.doc("brands/brandA").set({ name: "كافيه A", theme: {}, reward: { stampsRequired: 10, rewardTitle: "x" }, ownerId: "o" }),
    db.doc("branches/b1").set({
      brandId: "brandA",
      name: "وسط البلد",
      address: "",
      location: new GeoPoint(30, 31),
      geohash: "",
      radiusMeters: 100,
      openingHours: opts.hours ?? {},
      isActive: opts.isActive ?? true,
    }),
    db.doc("branchPrivate/b1").set({ brandId: "brandA", qrToken: "t", subscription: { endDate: Timestamp.fromMillis(now + 30 * DAY) } }),
    db.doc("menus/b1/categories/hot").set({ name: "مشروبات سخنة", order: 1, isAvailable: true }),
    db.doc("menus/b1/categories/off").set({ name: "موسمي", order: 2, isAvailable: false }),
    db.doc("menus/b1/items/latte").set({ categoryId: "hot", name: "لاتيه", price: 45, isAvailable: true, order: 1 }),
    db.doc("menus/b1/items/tea").set({ categoryId: "hot", name: "شاي", price: 12.5, isAvailable: true, order: 2 }),
    db.doc("menus/b1/items/mocha").set({ categoryId: "hot", name: "موكا", price: 55, isAvailable: false, order: 3 }),
    db.doc("menus/b1/items/sahlab").set({ categoryId: "off", name: "سحلب", price: 40, isAvailable: true, order: 1 }),
    db.doc("users/cust1").set({ name: "سارة", phone: "+201000000001", role: "customer", fcmTokens: ["tokA", "tokDead"], notificationsOptIn: true }),
  ]);
}

async function expectOrderError(p: Promise<unknown>, code: OrderErrorCode) {
  await expect(p).rejects.toSatisfy((e: unknown) => e instanceof OrderError && e.code === code);
}

beforeAll(() => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error("Run via: npm test (uses the Firestore emulator)");
  if (!getApps().length) initializeApp({ projectId: PROJECT });
  db = getFirestore();
});
beforeEach(clear);

describe("opening hours (Cairo time)", () => {
  // 2026-12-15 10:00 UTC = 12:00 القاهرة (شتا UTC+2)، يوم ثلاثاء
  const tueNoon = new Date("2026-12-15T10:00:00Z");
  const tueLateNight = new Date("2026-12-15T23:30:00Z"); // 01:30 الأربع القاهرة

  test("cairoClock", () => {
    expect(cairoClock(tueNoon)).toEqual({ day: "tue", minutes: 12 * 60 });
  });
  test("no hours configured = open", () => expect(isOpenAt({}, tueNoon)).toBe(true));
  test("inside and outside the day's window", () => {
    expect(isOpenAt({ tue: { open: "08:00", close: "23:00" } }, tueNoon)).toBe(true);
    expect(isOpenAt({ tue: { open: "14:00", close: "23:00" } }, tueNoon)).toBe(false);
  });
  test("closed day", () => expect(isOpenAt({ tue: null, wed: { open: "08:00", close: "23:00" } }, tueNoon)).toBe(false));
  test("window crossing midnight counts after midnight", () => {
    expect(isOpenAt({ tue: { open: "18:00", close: "02:00" }, wed: null }, tueLateNight)).toBe(true);
    expect(isOpenAt({ tue: { open: "18:00", close: "01:00" }, wed: null }, tueLateNight)).toBe(false);
  });
});

describe("parseOrderInput", () => {
  test("cleans notes and rejects bad lines", () => {
    expect(parseOrderInput({ branchId: "b1", items: [{ itemId: "latte", qty: 2, note: "  من غير سكر\n " }], notes: "" })).toEqual({
      branchId: "b1",
      items: [{ itemId: "latte", qty: 2, note: "من غير سكر" }],
    });
    for (const bad of [
      { branchId: "b1", items: [] },
      { branchId: "b1", items: [{ itemId: "latte", qty: 0 }] },
      { branchId: "b1", items: [{ itemId: "latte", qty: 1.5 }] },
      { branchId: "b1", items: [{ itemId: "latte", qty: 21 }] },
      { branchId: "b1", items: [{ itemId: "../x", qty: 1 }] },
      { branchId: "a/b", items: [{ itemId: "latte", qty: 1 }] },
      { branchId: "b1", items: Array.from({ length: 31 }, () => ({ itemId: "latte", qty: 1 })) },
    ]) {
      expect(() => parseOrderInput(bad)).toThrow(OrderError);
    }
  });
});

describe("createOrder", () => {
  test("prices come from the server, not the app", async () => {
    await seed();
    const res = await createOrderLogic(db, "cust1", {
      branchId: "b1",
      items: [
        { itemId: "latte", qty: 2, price: 1 }, // السعر اللي التطبيق بعته بيتجاهل
        { itemId: "tea", qty: 3, note: "سكر بره" },
      ],
      notes: "هاستلم بعد ربع ساعة",
      total: 1,
    });
    expect(res.total).toBe(127.5); // 2×45 + 3×12.5
    const o = (await db.doc(`orders/${res.orderId}`).get()).data() as Order;
    expect(o).toMatchObject({
      brandId: "brandA",
      brandName: "كافيه A",
      branchId: "b1",
      branchName: "وسط البلد",
      uid: "cust1",
      customerName: "سارة",
      customerPhone: "+201000000001",
      total: 127.5,
      status: "pending",
      notes: "هاستلم بعد ربع ساعة",
      pointsAwarded: false,
    });
    expect(o.items).toEqual([
      { itemId: "latte", name: "لاتيه", price: 45, qty: 2 },
      { itemId: "tea", name: "شاي", price: 12.5, qty: 3, note: "سكر بره" },
    ]);
    expect(o.statusHistory).toHaveLength(1);
  });

  test("unavailable item, unavailable category, or missing item", async () => {
    await seed();
    await expectOrderError(createOrderLogic(db, "cust1", { branchId: "b1", items: [{ itemId: "mocha", qty: 1 }] }), "ITEM_UNAVAILABLE");
    await expectOrderError(createOrderLogic(db, "cust1", { branchId: "b1", items: [{ itemId: "sahlab", qty: 1 }] }), "ITEM_UNAVAILABLE");
    await expectOrderError(createOrderLogic(db, "cust1", { branchId: "b1", items: [{ itemId: "ghost", qty: 1 }] }), "ITEM_UNAVAILABLE");
    await expect(
      createOrderLogic(db, "cust1", { branchId: "b1", items: [{ itemId: "latte", qty: 1 }, { itemId: "mocha", qty: 1 }] }),
    ).rejects.toMatchObject({ details: { itemIds: ["mocha"], names: ["موكا"] } });
    expect((await db.collection("orders").get()).size).toBe(0);
  });

  test("inactive or closed branch, missing profile", async () => {
    await seed({ isActive: false });
    await expectOrderError(createOrderLogic(db, "cust1", { branchId: "b1", items: [{ itemId: "latte", qty: 1 }] }), "BRANCH_INACTIVE");
    await expectOrderError(createOrderLogic(db, "cust1", { branchId: "nope", items: [{ itemId: "latte", qty: 1 }] }), "BRANCH_INACTIVE");

    await clear();
    await seed({ hours: { tue: { open: "14:00", close: "23:00" } } });
    const tueNoon = new Date("2026-12-15T10:00:00Z");
    await expectOrderError(createOrderLogic(db, "cust1", { branchId: "b1", items: [{ itemId: "latte", qty: 1 }] }, tueNoon), "BRANCH_CLOSED");
    await expectOrderError(createOrderLogic(db, "ghost", { branchId: "b1", items: [{ itemId: "latte", qty: 1 }] }), "PROFILE_REQUIRED");
  });

  test(`at most ${MAX_OPEN_ORDERS} open orders at once`, async () => {
    await seed();
    const one = { branchId: "b1", items: [{ itemId: "tea", qty: 1 }] };
    const ids = [];
    for (let i = 0; i < MAX_OPEN_ORDERS; i++) ids.push((await createOrderLogic(db, "cust1", one)).orderId);
    await expectOrderError(createOrderLogic(db, "cust1", one), "TOO_MANY_OPEN_ORDERS");
    // لما طلب يخلص، يقدر يطلب تاني
    await db.doc(`orders/${ids[0]}`).update({ status: "completed" });
    await expect(createOrderLogic(db, "cust1", one)).resolves.toBeDefined();
  });
});

describe("order updates", () => {
  const sent: { tokens: string[]; msg: PushMessage }[] = [];
  const sender: PushSender = async (tokens, msg) => {
    sent.push({ tokens, msg });
    return { invalidTokens: tokens.filter((t) => t === "tokDead") };
  };

  async function placeOrder() {
    await seed();
    const { orderId } = await createOrderLogic(db, "cust1", { branchId: "b1", items: [{ itemId: "latte", qty: 1 }] });
    return orderId;
  }
  async function move(orderId: string, to: Order["status"], actor = "mgr1") {
    const ref = db.doc(`orders/${orderId}`);
    const before = (await ref.get()).data() as Order;
    await ref.update({ status: to });
    const after = (await ref.get()).data() as Order;
    return handleOrderUpdate(db, orderId, before, after, actor, sender);
  }
  const card = async () => (await db.doc("cards/brandA_cust1").get()).data();

  beforeEach(() => {
    sent.length = 0;
  });

  test(`completed: +${ORDER_POINTS} on a new card, event logged, history kept, customer notified`, async () => {
    const id = await placeOrder();
    await move(id, "accepted");
    await move(id, "ready");
    const res = await move(id, "completed");
    expect(res).toEqual({ pointsAwarded: true, notified: true });

    expect(await card()).toMatchObject({ stamps: 2, totalStampsEver: 2, rewardsRedeemed: 0, joinedBranchId: "b1", customerName: "سارة" });
    expect((await card())!.lastScanDate).toBeUndefined();

    const events = await db.collection("stampEvents").get();
    expect(events.docs.map((d) => d.data())).toEqual([
      expect.objectContaining({ type: "order", points: 2, orderId: id, branchName: "وسط البلد", uid: "cust1", brandId: "brandA" }),
    ]);

    const o = (await db.doc(`orders/${id}`).get()).data() as Order;
    expect(o.pointsAwarded).toBe(true);
    expect(o.statusHistory.map((h) => h.status)).toEqual(["pending", "accepted", "ready", "completed"]);
    expect(o.statusHistory[3].by).toBe("mgr1");

    expect(sent.map((s) => s.msg.data.status)).toEqual(["accepted", "ready", "completed"]);
    expect(sent[2].msg.body).toContain("2 نقطة");
    // التوكن الميت اتمسح
    expect((await db.doc("users/cust1").get()).data()!.fcmTokens).toEqual(["tokA"]);
  });

  test("existing card: +2 and the daily scan limit is untouched", async () => {
    const id = await placeOrder();
    await db.doc("cards/brandA_cust1").set({
      brandId: "brandA", uid: "cust1", customerName: "سارة", stamps: 5, totalStampsEver: 9, rewardsRedeemed: 1,
      lastScanDate: "2026-12-15", joinedAt: Timestamp.now(), joinedBranchId: "b0",
    });
    await move(id, "accepted");
    await move(id, "ready");
    await move(id, "completed");
    expect(await card()).toMatchObject({ stamps: 7, totalStampsEver: 11, lastScanDate: "2026-12-15", joinedBranchId: "b0" });
  });

  test("points are added once even if the trigger runs twice", async () => {
    const id = await placeOrder();
    await move(id, "accepted");
    await move(id, "ready");
    const ref = db.doc(`orders/${id}`);
    const before = (await ref.get()).data() as Order;
    await ref.update({ status: "completed" });
    const after = (await ref.get()).data() as Order;
    await Promise.all([
      handleOrderUpdate(db, id, before, after, "mgr1", sender),
      handleOrderUpdate(db, id, before, after, "mgr1", sender),
    ]);
    expect((await card())!.stamps).toBe(2);
    expect((await db.collection("stampEvents").get()).size).toBe(1);
  });

  test("cancelled: no points; customer who cancelled isn't notified, staff cancel is", async () => {
    const a = await placeOrder();
    await move(a, "cancelled", "cust1");
    expect(sent).toHaveLength(0);

    const { orderId: b } = await createOrderLogic(db, "cust1", { branchId: "b1", items: [{ itemId: "tea", qty: 1 }] });
    await move(b, "cancelled", "mgr1");
    expect(sent.map((s) => s.msg.data.status)).toEqual(["cancelled"]);
    expect(await card()).toBeUndefined();
  });

  test("a failing push doesn't undo the points", async () => {
    const id = await placeOrder();
    await move(id, "accepted");
    await move(id, "ready");
    const ref = db.doc(`orders/${id}`);
    const before = (await ref.get()).data() as Order;
    await ref.update({ status: "completed" });
    const res = await handleOrderUpdate(db, id, before, (await ref.get()).data() as Order, "mgr1", async () => {
      throw new Error("FCM down");
    });
    expect(res).toEqual({ pointsAwarded: true, notified: false });
    expect((await card())!.stamps).toBe(2);
  });

  test("no status change = nothing happens (e.g. the history write itself)", async () => {
    const id = await placeOrder();
    const o = (await db.doc(`orders/${id}`).get()).data() as Order;
    expect(await handleOrderUpdate(db, id, o, o, "mgr1", sender)).toEqual({ pointsAwarded: false, notified: false });
  });

  test("push texts", () => {
    const o = { branchName: "وسط البلد", brandName: "كافيه A" } as Order;
    expect(orderPush(o, "x", "ready")?.title).toContain("جاهز");
    expect(orderPush(o, "x", "pending")).toBeNull();
  });
});
