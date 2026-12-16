import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  initializeTestEnvironment,
  type RulesTestContext,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { doc, setDoc, Timestamp, GeoPoint, type Firestore } from "firebase/firestore";

export const PROJECT_ID = "demo-loyalty";

/** كل الأدوار اللي بنجرّبها */
export const users = {
  customer: { uid: "cust1", claims: { role: "customer", phone_number: "+201000000001" } },
  otherCustomer: { uid: "cust2", claims: { role: "customer", phone_number: "+201000000002" } },
  managerA1: { uid: "mgrA1", claims: { role: "branch_manager", brandIds: ["brandA"], branchIds: ["branchA1"] } },
  ownerA: { uid: "ownerA", claims: { role: "brand_owner", brandIds: ["brandA"] } },
  ownerB: { uid: "ownerB", claims: { role: "brand_owner", brandIds: ["brandB"] } },
  admin: { uid: "admin", claims: { role: "super_admin" } },
} as const;

export type Persona = keyof typeof users;

export async function createEnv(): Promise<RulesTestEnvironment> {
  const root = resolve(__dirname, "../..");
  return initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules: readFileSync(resolve(root, "firestore.rules"), "utf8") },
    storage: { rules: readFileSync(resolve(root, "storage.rules"), "utf8") },
  });
}

export function as(env: RulesTestEnvironment, who: Persona | "anon") {
  return who === "anon"
    ? env.unauthenticatedContext()
    : env.authenticatedContext(users[who].uid, users[who].claims as Record<string, unknown>);
}

export const db = (ctx: RulesTestContext) => ctx.firestore() as unknown as Firestore;

const now = Timestamp.now();

export const brand = (name: string, ownerId: string) => ({
  name,
  logo: "",
  theme: { primaryColor: "#6B4226", accentColor: "#E8A33D", cardBackground: "#6B4226", stampIcon: "cup" },
  reward: { stampsRequired: 10, rewardTitle: "مشروب مجاني" },
  notificationTemplates: {
    normal: { title: "t", body: "b" },
    nearReward: { title: "t", body: "b" },
    winback: { title: "t", body: "b" },
  },
  ownerId,
  createdAt: now,
});

export const branch = (brandId: string, name: string) => ({
  brandId,
  name,
  address: "القاهرة",
  location: new GeoPoint(30.04, 31.23),
  geohash: "stq4",
  radiusMeters: 300,
  openingHours: { sat: { open: "08:00", close: "23:00" } },
  isActive: true,
});

export const order = (brandId: string, branchId: string, uid: string, status = "pending") => ({
  brandId,
  branchId,
  uid,
  customerName: "عميل",
  items: [{ itemId: "i1", name: "لاتيه", price: 60, qty: 1 }],
  total: 60,
  status,
  pointsAwarded: false,
  statusHistory: [],
  createdAt: now,
  updatedAt: now,
});

/** داتا ثابتة قبل كل تست */
export async function seed(env: RulesTestEnvironment) {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const d = db(ctx);
    const put = (path: string, data: object) => setDoc(doc(d, path), data);
    await Promise.all([
      put("brands/brandA", brand("كافيه A", "ownerA")),
      put("brands/brandB", brand("كافيه B", "ownerB")),
      put("branches/branchA1", branch("brandA", "فرع A1")),
      put("branches/branchA2", branch("brandA", "فرع A2")),
      put("branches/branchB1", branch("brandB", "فرع B1")),
      put("branchPrivate/branchA1", { brandId: "brandA", qrToken: "tokA1", subscription: { plan: "basic", paid: true } }),
      put("branchPrivate/branchA2", { brandId: "brandA", qrToken: "tokA2", subscription: { plan: "basic", paid: true } }),
      put("branchPrivate/branchB1", { brandId: "brandB", qrToken: "tokB1", subscription: { plan: "basic", paid: false } }),
      put("branchPrivate/branchA1/payments/pay1", { amount: 500, months: 1, note: "", recordedBy: "admin", periodStart: now, periodEnd: now, createdAt: now }),
      put("adminAlerts/alert1", { type: "expiring", branchId: "branchA1", brandId: "brandA", branchName: "A1", brandName: "A", daysLeft: 3, endDate: now, resolved: false, createdAt: now }),
      put("users/cust1", { name: "عميل 1", phone: "+201000000001", role: "customer", fcmTokens: [], notificationsOptIn: true, createdAt: now }),
      put("users/cust2", { name: "عميل 2", phone: "+201000000002", role: "customer", fcmTokens: [], notificationsOptIn: false, createdAt: now }),
      put("cards/brandA_cust1", { brandId: "brandA", uid: "cust1", customerName: "عميل 1", stamps: 3, totalStampsEver: 3, rewardsRedeemed: 0, joinedAt: now, joinedBranchId: "branchA1" }),
      put("cards/brandB_cust2", { brandId: "brandB", uid: "cust2", customerName: "عميل 2", stamps: 1, totalStampsEver: 1, rewardsRedeemed: 0, joinedAt: now, joinedBranchId: "branchB1" }),
      put("redeemCodes/codeA", { cardId: "brandA_cust1", brandId: "brandA", uid: "cust1", createdAt: now, expiresAt: now }),
      put("stampEvents/eA", { cardId: "brandA_cust1", brandId: "brandA", uid: "cust1", branchId: "branchA1", type: "scan", points: 1, createdAt: now }),
      put("stampEvents/eB", { cardId: "brandB_cust2", brandId: "brandB", uid: "cust2", branchId: "branchB1", type: "scan", points: 1, createdAt: now }),
      put("menus/branchA1/categories/c1", { name: "مشروبات", order: 0, isAvailable: true }),
      put("menus/branchA1/items/i1", { categoryId: "c1", name: "لاتيه", price: 60, isAvailable: true, order: 0 }),
      put("menus/branchB1/items/iB", { categoryId: "c1", name: "شاي", price: 20, isAvailable: true, order: 0 }),
      put("orders/oA1", order("brandA", "branchA1", "cust1")),
      put("orders/oA2", order("brandA", "branchA2", "cust1")),
      put("orders/oB1", order("brandB", "branchB1", "cust2")),
      put("orders/oA1done", order("brandA", "branchA1", "cust1", "completed")),
      put("campaigns/campA", { scope: "brand", brandId: "brandA", title: "عرض", body: "خصم", segment: { type: "all" }, createdBy: "ownerA", createdAt: now }),
      put("campaigns/campAsent", { scope: "brand", brandId: "brandA", title: "عرض", body: "خصم", segment: { type: "all" }, createdBy: "ownerA", createdAt: now, sentAt: now }),
      put("campaigns/campAfailed", { scope: "brand", brandId: "brandA", title: "عرض", body: "خصم", segment: { type: "all" }, createdBy: "ownerA", createdAt: now, status: "failed" }),
      put("campaigns/campG", { scope: "global", title: "عام", body: "للكل", segment: { type: "all" }, createdBy: "admin", createdAt: now }),
      put("notificationLog/cust1_brandA_2026-12-15", { uid: "cust1", brandId: "brandA", branchId: "branchA1", template: "normal", sentAt: now }),
    ]);
  });
}
