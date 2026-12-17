import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import { getApps, initializeApp } from "firebase-admin/app";
import { getFirestore, Timestamp, type Firestore } from "firebase-admin/firestore";

import { sendCampaignNowLogic } from "../src/campaign/sendCampaign";
import type { PushMessage, PushSender } from "../src/lib/push";
import type { AuthClaims } from "../src/models";
import { UpdateOrderError, updateOrderStatusLogic } from "../src/order/updateOrderStatus";

// الـ APIs اللي بتحل محل الـ Firestore triggers (updateOrderStatus وsendCampaign)

const PROJECT = "demo-loyalty";
const NOW = new Date("2026-12-15T10:00:00Z");
let db: Firestore;
const sent: { fids: string[]; msg: PushMessage }[] = [];
const sender: PushSender = async (fids, msg) => {
  sent.push({ fids, msg });
  return { invalidTokens: [] };
};

const MGR: AuthClaims = { role: "branch_manager", brandIds: ["brandA"], branchIds: ["b1"] };
const OTHER_MGR: AuthClaims = { role: "branch_manager", brandIds: ["brandA"], branchIds: ["b2"] };
const OWNER: AuthClaims = { role: "brand_owner", brandIds: ["brandA"] };
const OTHER_OWNER: AuthClaims = { role: "brand_owner", brandIds: ["brandB"] };
const CUSTOMER: AuthClaims = { role: "customer" };

async function clear() {
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: "DELETE" });
}

async function order(id: string, status = "pending") {
  await db.doc(`orders/${id}`).set({
    uid: "cust1", brandId: "brandA", branchId: "b1", brandName: "كافيه A", branchName: "وسط البلد",
    customerName: "منى", items: [], total: 50, status, createdAt: Timestamp.fromDate(NOW), statusHistory: [],
  });
}

beforeAll(() => {
  if (!getApps().length) initializeApp({ projectId: PROJECT });
  db = getFirestore();
});
beforeEach(async () => {
  await clear();
  sent.length = 0;
  await db.doc("users/cust1").set({ name: "منى", role: "customer", fcmTokens: ["fid-1"], notificationsOptIn: false });
});

const expectCode = async (p: Promise<unknown>, code: string) => {
  await expect(p).rejects.toBeInstanceOf(UpdateOrderError);
  await expect(p).rejects.toMatchObject({ code });
};

describe("updateOrderStatus", () => {
  test("الدورة كاملة: قبول ← جاهز ← اتسلّم = نقطتين وإشعار مع كل خطوة", async () => {
    await order("o1");
    for (const s of ["accepted", "ready", "completed"]) {
      await updateOrderStatusLogic(db, "mgr1", MGR, { orderId: "o1", status: s }, sender, NOW);
    }
    const o = (await db.doc("orders/o1").get()).data()!;
    expect(o.status).toBe("completed");
    expect(o.pointsAwarded).toBe(true);
    expect(o.statusHistory.map((h: { status: string; by: string }) => `${h.status}:${h.by}`)).toEqual(["accepted:mgr1", "ready:mgr1", "completed:mgr1"]);
    expect((await db.doc("cards/brandA_cust1").get()).get("stamps")).toBe(2);
    expect(sent.map((s) => s.msg.data.status)).toEqual(["accepted", "ready", "completed"]);
  });

  test("صاحب البراند يقدر، ومدير فرع تاني أو براند تاني أو عميل لأ", async () => {
    await order("o1");
    await expectCode(updateOrderStatusLogic(db, "x", OTHER_MGR, { orderId: "o1", status: "accepted" }, sender), "PERMISSION_DENIED");
    await expectCode(updateOrderStatusLogic(db, "x", OTHER_OWNER, { orderId: "o1", status: "accepted" }, sender), "PERMISSION_DENIED");
    await expectCode(updateOrderStatusLogic(db, "cust2", CUSTOMER, { orderId: "o1", status: "cancelled" }, sender), "PERMISSION_DENIED");
    await updateOrderStatusLogic(db, "own", OWNER, { orderId: "o1", status: "accepted" }, sender, NOW);
    expect((await db.doc("orders/o1").get()).get("status")).toBe("accepted");
  });

  test("ممنوع القفز أو الرجوع أو تغيير طلب خلص", async () => {
    await order("o1");
    await expectCode(updateOrderStatusLogic(db, "m", MGR, { orderId: "o1", status: "completed" }, sender), "INVALID_TRANSITION");
    await order("o2", "completed");
    await expectCode(updateOrderStatusLogic(db, "m", MGR, { orderId: "o2", status: "cancelled" }, sender), "INVALID_TRANSITION");
    await order("o3", "ready");
    await expectCode(updateOrderStatusLogic(db, "m", MGR, { orderId: "o3", status: "accepted" }, sender), "INVALID_TRANSITION");
    expect(sent).toHaveLength(0);
  });

  test("العميل يلغي طلبه وهو لسه مستني بس، ومايتبعتلوش إشعار", async () => {
    await order("o1");
    await updateOrderStatusLogic(db, "cust1", CUSTOMER, { orderId: "o1", status: "cancelled" }, sender, NOW);
    const o = (await db.doc("orders/o1").get()).data()!;
    expect(o.status).toBe("cancelled");
    expect(o.statusHistory[0]).toMatchObject({ status: "cancelled", by: "cust1" });
    expect(sent).toHaveLength(0);
    await order("o2", "accepted");
    await expectCode(updateOrderStatusLogic(db, "cust1", CUSTOMER, { orderId: "o2", status: "cancelled" }, sender), "INVALID_TRANSITION");
    await order("o3");
    await expectCode(updateOrderStatusLogic(db, "cust1", CUSTOMER, { orderId: "o3", status: "accepted" }, sender), "INVALID_TRANSITION");
  });

  test("داتا غلط أو طلب مش موجود", async () => {
    await expectCode(updateOrderStatusLogic(db, "m", MGR, { orderId: "a/b", status: "accepted" }, sender), "INVALID_ARGUMENT");
    await expectCode(updateOrderStatusLogic(db, "m", MGR, { orderId: "o1", status: "done" }, sender), "INVALID_ARGUMENT");
    await expectCode(updateOrderStatusLogic(db, "m", MGR, { orderId: "nope", status: "accepted" }, sender), "NOT_FOUND");
  });

  test("موظفين داسوا 'اتسلّم' في نفس اللحظة: النقط مرة واحدة", async () => {
    await order("o1", "ready");
    const r = await Promise.allSettled([
      updateOrderStatusLogic(db, "m1", MGR, { orderId: "o1", status: "completed" }, sender, NOW),
      updateOrderStatusLogic(db, "m2", OWNER, { orderId: "o1", status: "completed" }, sender, NOW),
    ]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect((await db.doc("cards/brandA_cust1").get()).get("stamps")).toBe(2);
  });
});

describe("sendCampaign", () => {
  beforeEach(async () => {
    await db.doc("brands/brandA").set({ name: "كافيه A", theme: {}, reward: { stampsRequired: 10, rewardTitle: "مشروب" } });
    await db.doc("users/cust1").update({ notificationsOptIn: true });
    await db.doc("cards/brandA_cust1").set({ brandId: "brandA", uid: "cust1", customerName: "منى", stamps: 3, joinedAt: Timestamp.fromDate(NOW) });
  });
  const campaign = (id: string, extra: Record<string, unknown> = {}) =>
    db.doc(`campaigns/${id}`).set({
      scope: "brand", brandId: "brandA", title: "عرض", body: "خصم", segment: { type: "all" },
      createdBy: "staff1", createdAt: Timestamp.fromDate(NOW), ...extra,
    });

  test("اللي عمل الحملة يبعتها، ومرة واحدة بس", async () => {
    await campaign("c1");
    expect(await sendCampaignNowLogic(db, "staff1", { campaignId: "c1" }, sender, NOW)).toMatchObject({ status: "sent", sent: 1 });
    expect(await sendCampaignNowLogic(db, "staff1", { campaignId: "c1" }, sender, NOW)).toEqual({ status: "skipped" });
    expect(sent).toHaveLength(1);
  });

  test("حد تاني مايقدرش يبعت حملة مش بتاعته", async () => {
    await campaign("c1");
    await expect(sendCampaignNowLogic(db, "staff2", { campaignId: "c1" }, sender, NOW)).rejects.toMatchObject({ code: "not-found" });
    await expect(sendCampaignNowLogic(db, "staff1", { campaignId: "../x" }, sender, NOW)).rejects.toMatchObject({ code: "invalid-argument" });
    expect(sent).toHaveLength(0);
  });

  test("حملة مجدولة لبعدين ماتتبعتش دلوقتي", async () => {
    await campaign("c2", { status: "scheduled", scheduledAt: Timestamp.fromMillis(NOW.getTime() + 3600_000) });
    expect(await sendCampaignNowLogic(db, "staff1", { campaignId: "c2" }, sender, NOW)).toEqual({ status: "skipped" });
    expect(sent).toHaveLength(0);
  });
});
