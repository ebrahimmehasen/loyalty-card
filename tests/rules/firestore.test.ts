import { afterAll, beforeAll, beforeEach, describe, test } from "vitest";
import { assertFails, assertSucceeds, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import {
  addDoc,
  arrayUnion,
  deleteField,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { as, brand, branch, createEnv, db, order, seed, type Persona } from "./setup";

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await createEnv();
});
afterAll(async () => {
  await env.cleanup();
});
beforeEach(async () => {
  await seed(env);
});

const fs = (who: Persona | "anon") => db(as(env, who));
const ALL: (Persona | "anon")[] = ["anon", "customer", "otherCustomer", "managerA1", "ownerA", "ownerB", "admin"];

/** يجرّب نفس العملية على كل الأدوار: اللي في allowed لازم ينجح، والباقي لازم يفشل */
function matrix(name: string, allowed: (Persona | "anon")[], op: (who: Persona | "anon") => Promise<unknown>) {
  describe(name, () => {
    for (const who of ALL) {
      const ok = allowed.includes(who);
      test(`${who} → ${ok ? "allowed" : "denied"}`, async () => {
        if (ok) await assertSucceeds(op(who));
        else await assertFails(op(who));
      });
    }
  });
}

// ===================== brands =====================
describe("brands", () => {
  matrix("read", ["customer", "otherCustomer", "managerA1", "ownerA", "ownerB", "admin"], (w) =>
    getDoc(doc(fs(w), "brands/brandA"))
  );

  matrix("owner updates theme + reward", ["ownerA", "admin"], (w) =>
    updateDoc(doc(fs(w), "brands/brandA"), {
      "theme.primaryColor": "#112233",
      "reward.stampsRequired": 8,
    })
  );

  matrix("owner edits proximity templates", ["ownerA", "admin"], (w) =>
    updateDoc(doc(fs(w), "brands/brandA"), {
      "notificationTemplates.normal": { title: "☕ إنت قريب من {brandName}!", body: "فرع {branchName} جنبك" },
    })
  );

  test("templates must stay short and complete", async () => {
    const ref = doc(fs("ownerA"), "brands/brandA");
    await assertFails(updateDoc(ref, { "notificationTemplates.normal.title": "x".repeat(66) }));
    await assertFails(updateDoc(ref, { "notificationTemplates.winback.body": "x".repeat(181) }));
    await assertFails(updateDoc(ref, { "notificationTemplates.normal.body": "" }));
    await assertFails(updateDoc(ref, { "notificationTemplates.nearReward": deleteField() }));
    await assertFails(updateDoc(ref, { "notificationTemplates.extra": { title: "t", body: "b" } }));
    await assertFails(updateDoc(ref, { "notificationTemplates.normal.icon": "x" }));
    await assertSucceeds(updateDoc(ref, { "notificationTemplates.winback.body": "x".repeat(180) }));
  });

  test("manager can't edit templates", async () => {
    await assertFails(updateDoc(doc(fs("managerA1"), "brands/brandA"), { "notificationTemplates.normal.title": "x" }));
  });

  matrix("create brand", ["admin"], (w) => setDoc(doc(fs(w), "brands/new"), brand("جديد", "x")));
  matrix("delete brand", ["admin"], (w) => deleteDoc(doc(fs(w), "brands/brandA")));

  test("owner cannot change ownerId", async () => {
    await assertFails(updateDoc(doc(fs("ownerA"), "brands/brandA"), { ownerId: "ownerA2" }));
  });
  test("owner cannot set an invalid color", async () => {
    await assertFails(updateDoc(doc(fs("ownerA"), "brands/brandA"), { "theme.primaryColor": "red" }));
  });
  test("owner cannot set stampsRequired out of range", async () => {
    await assertFails(updateDoc(doc(fs("ownerA"), "brands/brandA"), { "reward.stampsRequired": 0 }));
  });
});

// ===================== branches =====================
describe("branches", () => {
  matrix("read", ["customer", "otherCustomer", "managerA1", "ownerA", "ownerB", "admin"], (w) =>
    getDoc(doc(fs(w), "branches/branchA1"))
  );

  matrix("update openingHours of A1", ["managerA1", "ownerA", "admin"], (w) =>
    updateDoc(doc(fs(w), "branches/branchA1"), { openingHours: { sat: null } })
  );

  matrix("update openingHours of A2 (other branch, same brand)", ["ownerA", "admin"], (w) =>
    updateDoc(doc(fs(w), "branches/branchA2"), { openingHours: { sat: null } })
  );

  matrix("create branch", ["admin"], (w) => setDoc(doc(fs(w), "branches/new"), branch("brandA", "جديد")));

  test("manager cannot rename branch", async () => {
    await assertFails(updateDoc(doc(fs("managerA1"), "branches/branchA1"), { name: "x" }));
  });
  test("owner cannot activate a branch (isActive is admin-only)", async () => {
    await assertFails(updateDoc(doc(fs("ownerA"), "branches/branchA1"), { isActive: false }));
  });
  test("radius must be 50..2000", async () => {
    await assertFails(updateDoc(doc(fs("ownerA"), "branches/branchA1"), { radiusMeters: 10 }));
    await assertSucceeds(updateDoc(doc(fs("ownerA"), "branches/branchA1"), { radiusMeters: 500 }));
  });
});

// ===================== branchPrivate =====================
describe("branchPrivate", () => {
  matrix("read A1 (qrToken + subscription)", ["managerA1", "ownerA", "admin"], (w) =>
    getDoc(doc(fs(w), "branchPrivate/branchA1"))
  );
  matrix("read A2", ["ownerA", "admin"], (w) => getDoc(doc(fs(w), "branchPrivate/branchA2")));
  matrix("write", ["admin"], (w) => updateDoc(doc(fs(w), "branchPrivate/branchA1"), { qrToken: "new" }));

  // سجل المدفوعات: الأدمن وصاحب البراند يشوفوه، ومحدش يكتب فيه غير الـ Function
  matrix("read payments", ["ownerA", "admin"], (w) => getDoc(doc(fs(w), "branchPrivate/branchA1/payments/pay1")));
  matrix("write payments", [], (w) => setDoc(doc(fs(w), "branchPrivate/branchA1/payments/fake"), { amount: 1 }));
});

// ===================== adminAlerts =====================
describe("adminAlerts", () => {
  matrix("read", ["admin"], (w) => getDoc(doc(fs(w), "adminAlerts/alert1")));
  matrix("resolve", ["admin"], (w) => updateDoc(doc(fs(w), "adminAlerts/alert1"), { resolved: true, resolvedAt: serverTimestamp() }));
  matrix("create", [], (w) => setDoc(doc(fs(w), "adminAlerts/fake"), { type: "expiring", resolved: false }));
  test("admin can only resolve, not rewrite", async () => {
    await assertFails(updateDoc(doc(fs("admin"), "adminAlerts/alert1"), { daysLeft: 99 }));
  });
});

// ===================== mail (Trigger Email) =====================
describe("mail", () => {
  matrix("read or write", [], (w) => setDoc(doc(fs(w), "mail/m1"), { to: "x@y.z" }));
});

// ===================== users =====================
describe("users", () => {
  matrix("read cust1", ["customer", "admin"], (w) => getDoc(doc(fs(w), "users/cust1")));

  test("customer saves push tokens, but not an unbounded list", async () => {
    await assertSucceeds(updateDoc(doc(fs("customer"), "users/cust1"), { fcmTokens: arrayUnion("device-token-1") }));
    await assertFails(
      updateDoc(doc(fs("customer"), "users/cust1"), { fcmTokens: Array.from({ length: 11 }, (_, i) => `t${i}`) })
    );
    await assertFails(updateDoc(doc(fs("customer"), "users/cust1"), { fcmTokens: "not-a-list" }));
  });

  test("customer creates own profile", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => deleteDoc(doc(db(ctx), "users/cust1")));
    await assertSucceeds(
      setDoc(doc(fs("customer"), "users/cust1"), {
        name: "أحمد",
        phone: "+201000000001",
        role: "customer",
        fcmTokens: [],
        notificationsOptIn: true,
        createdAt: serverTimestamp(),
      })
    );
  });

  test("customer cannot create profile as staff", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => deleteDoc(doc(db(ctx), "users/cust1")));
    await assertFails(
      setDoc(doc(fs("customer"), "users/cust1"), {
        name: "أحمد",
        phone: "+201000000001",
        role: "super_admin",
        fcmTokens: [],
        notificationsOptIn: true,
        createdAt: serverTimestamp(),
      })
    );
  });

  test("customer cannot use someone else's phone", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => deleteDoc(doc(db(ctx), "users/cust1")));
    await assertFails(
      setDoc(doc(fs("customer"), "users/cust1"), {
        name: "أحمد",
        phone: "+201999999999",
        role: "customer",
        fcmTokens: [],
        notificationsOptIn: true,
        createdAt: serverTimestamp(),
      })
    );
  });

  test("customer cannot create someone else's profile", async () => {
    await assertFails(
      setDoc(doc(fs("customer"), "users/someoneElse"), {
        name: "x",
        phone: "+201000000001",
        role: "customer",
        fcmTokens: [],
        notificationsOptIn: true,
        createdAt: serverTimestamp(),
      })
    );
  });

  matrix("update name of cust1", ["customer", "admin"], (w) => updateDoc(doc(fs(w), "users/cust1"), { name: "جديد" }));

  test("customer cannot promote self", async () => {
    await assertFails(updateDoc(doc(fs("customer"), "users/cust1"), { role: "super_admin" }));
    await assertFails(updateDoc(doc(fs("customer"), "users/cust1"), { brandIds: ["brandA"] }));
  });
  test("customer cannot change phone", async () => {
    await assertFails(updateDoc(doc(fs("customer"), "users/cust1"), { phone: "+201111111111" }));
  });
});

// ===================== cards =====================
describe("cards", () => {
  matrix("read brandA_cust1", ["customer", "managerA1", "ownerA", "admin"], (w) =>
    getDoc(doc(fs(w), "cards/brandA_cust1"))
  );

  matrix("write stamps directly (nobody, not even admin)", [], (w) =>
    updateDoc(doc(fs(w), "cards/brandA_cust1"), { stamps: 99 })
  );

  matrix("create card directly (nobody)", [], (w) =>
    setDoc(doc(fs(w), "cards/brandA_cust2"), { brandId: "brandA", uid: "cust2", stamps: 10 })
  );

  test("customer lists only own cards", async () => {
    await assertSucceeds(getDocs(query(collection(fs("customer"), "cards"), where("uid", "==", "cust1"))));
    await assertFails(getDocs(collection(fs("customer"), "cards")));
  });

  test("owner lists brand customers", async () => {
    await assertSucceeds(getDocs(query(collection(fs("ownerA"), "cards"), where("brandId", "==", "brandA"))));
    await assertFails(getDocs(query(collection(fs("ownerA"), "cards"), where("brandId", "==", "brandB"))));
  });
});

// ===================== stampEvents =====================
describe("stampEvents", () => {
  matrix("read eA", ["customer", "managerA1", "ownerA", "admin"], (w) => getDoc(doc(fs(w), "stampEvents/eA")));
  matrix("create event (nobody)", [], (w) =>
    addDoc(collection(fs(w), "stampEvents"), { cardId: "brandA_cust1", brandId: "brandA", uid: "cust1", type: "scan", points: 5 })
  );
  test("customer lists own history (sorted, as the app does)", async () => {
    await assertSucceeds(
      getDocs(query(collection(fs("customer"), "stampEvents"), where("uid", "==", "cust1"), where("brandId", "==", "brandA"), orderBy("createdAt", "desc"), limit(50)))
    );
    await assertFails(getDocs(query(collection(fs("otherCustomer"), "stampEvents"), where("brandId", "==", "brandA"))));
  });
});

// ===================== redeemCodes =====================
describe("redeemCodes", () => {
  // حتى صاحب الكارت: الكود بيوصله من الـ Function بس
  matrix("read (nobody)", [], (w) => getDoc(doc(fs(w), "redeemCodes/codeA")));
  matrix("create (nobody)", [], (w) =>
    setDoc(doc(fs(w), "redeemCodes/forged"), { cardId: "brandA_cust1", brandId: "brandA", uid: "cust1" })
  );
  matrix("mark used (nobody)", [], (w) => updateDoc(doc(fs(w), "redeemCodes/codeA"), { usedAt: "now" }));
});

// ===================== menus =====================
describe("menus", () => {
  matrix("read items", ALL, (w) => getDoc(doc(fs(w), "menus/branchA1/items/i1")));

  matrix("update item price in A1", ["managerA1", "ownerA", "admin"], (w) =>
    updateDoc(doc(fs(w), "menus/branchA1/items/i1"), { price: 65 })
  );

  matrix("create category in A1", ["managerA1", "ownerA", "admin"], (w) =>
    setDoc(doc(fs(w), "menus/branchA1/categories/c2"), { name: "حلويات", order: 1, isAvailable: true })
  );

  matrix("update item in B1", ["ownerB", "admin"], (w) =>
    updateDoc(doc(fs(w), "menus/branchB1/items/iB"), { isAvailable: false })
  );

  test("negative price rejected", async () => {
    await assertFails(updateDoc(doc(fs("ownerA"), "menus/branchA1/items/i1"), { price: -1 }));
  });
});

// ===================== orders =====================
describe("orders", () => {
  matrix("read oA1", ["customer", "managerA1", "ownerA", "admin"], (w) => getDoc(doc(fs(w), "orders/oA1")));
  matrix("read oA2 (other branch)", ["customer", "ownerA", "admin"], (w) => getDoc(doc(fs(w), "orders/oA2")));

  test("customer lists own orders the way the app does", async () => {
    await assertSucceeds(
      getDocs(query(collection(fs("customer"), "orders"), where("uid", "==", "cust1"), where("status", "in", ["pending", "accepted", "ready"]), orderBy("createdAt", "desc"), limit(5)))
    );
    await assertSucceeds(getDocs(query(collection(fs("customer"), "orders"), where("uid", "==", "cust1"), orderBy("createdAt", "desc"), limit(20))));
    await assertFails(getDocs(query(collection(fs("customer"), "orders"), where("branchId", "==", "branchA1"))));
  });

  test("customer cancels own pending order only", async () => {
    await assertSucceeds(updateDoc(doc(fs("customer"), "orders/oA1"), { status: "cancelled", updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(fs("otherCustomer"), "orders/oA2"), { status: "cancelled", updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(fs("customer"), "orders/oA1done"), { status: "cancelled", updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(fs("customer"), "orders/oA2"), { status: "accepted", updatedAt: serverTimestamp() }));
  });

  test("statusHistory and pointsAwarded are Function-only", async () => {
    await assertFails(updateDoc(doc(fs("managerA1"), "orders/oA1"), { status: "accepted", pointsAwarded: true }));
    await assertFails(updateDoc(doc(fs("customer"), "orders/oA1"), { status: "cancelled", statusHistory: [{ status: "cancelled", by: "cust1" }] }));
  });

  matrix("create order directly (createOrder function only)", [], (w) =>
    setDoc(doc(fs(w), "orders/new"), order("brandA", "branchA1", "cust1"))
  );

  matrix("accept oA1", ["managerA1", "ownerA", "admin"], (w) =>
    updateDoc(doc(fs(w), "orders/oA1"), { status: "accepted", updatedAt: serverTimestamp() })
  );

  test("staff cannot skip to completed", async () => {
    await assertFails(updateDoc(doc(fs("managerA1"), "orders/oA1"), { status: "completed" }));
  });

  test("staff cannot reopen a completed order", async () => {
    await assertFails(updateDoc(doc(fs("managerA1"), "orders/oA1done"), { status: "pending" }));
    await assertFails(updateDoc(doc(fs("managerA1"), "orders/oA1done"), { status: "cancelled" }));
  });

  test("staff cannot change total or pointsAwarded", async () => {
    await assertFails(updateDoc(doc(fs("managerA1"), "orders/oA1"), { total: 1 }));
    await assertFails(updateDoc(doc(fs("ownerA"), "orders/oA1"), { pointsAwarded: true }));
  });

  test("full staff flow pending → accepted → ready → completed", async () => {
    const ref = doc(fs("managerA1"), "orders/oA1");
    await assertSucceeds(updateDoc(ref, { status: "accepted" }));
    await assertSucceeds(updateDoc(ref, { status: "ready" }));
    await assertSucceeds(updateDoc(ref, { status: "completed" }));
  });

  test("customer cancels own pending order", async () => {
    await assertSucceeds(updateDoc(doc(fs("customer"), "orders/oA1"), { status: "cancelled" }));
  });
  test("customer cannot complete own order", async () => {
    await assertFails(updateDoc(doc(fs("customer"), "orders/oA1"), { status: "completed" }));
  });
  test("customer cannot cancel after accepted", async () => {
    await assertSucceeds(updateDoc(doc(fs("managerA1"), "orders/oA1"), { status: "accepted" }));
    await assertFails(updateDoc(doc(fs("customer"), "orders/oA1"), { status: "cancelled" }));
  });
  test("other customer cannot cancel", async () => {
    await assertFails(updateDoc(doc(fs("otherCustomer"), "orders/oA1"), { status: "cancelled" }));
  });

  test("manager lists only own branch orders", async () => {
    await assertSucceeds(getDocs(query(collection(fs("managerA1"), "orders"), where("branchId", "==", "branchA1"))));
    await assertFails(getDocs(query(collection(fs("managerA1"), "orders"), where("branchId", "==", "branchA2"))));
  });
});

// ===================== campaigns =====================
describe("campaigns", () => {
  const newBrandCampaign = (createdBy: string) => ({
    scope: "brand",
    brandId: "brandA",
    title: "عرض جديد",
    body: "اطلب واكسب ×2",
    segment: { type: "inactive", days: 14 },
    createdBy,
    createdAt: serverTimestamp(),
  });

  matrix("read brand campaign", ["managerA1", "ownerA", "admin"], (w) => getDoc(doc(fs(w), "campaigns/campA")));
  matrix("read global campaign", ["admin"], (w) => getDoc(doc(fs(w), "campaigns/campG")));

  test("owner and manager create brand campaign", async () => {
    await assertSucceeds(addDoc(collection(fs("ownerA"), "campaigns"), newBrandCampaign("ownerA")));
    await assertSucceeds(addDoc(collection(fs("managerA1"), "campaigns"), newBrandCampaign("mgrA1")));
  });
  test("other brand owner cannot create for brandA", async () => {
    await assertFails(addDoc(collection(fs("ownerB"), "campaigns"), newBrandCampaign("ownerB")));
  });
  test("owner cannot create global campaign", async () => {
    await assertFails(addDoc(collection(fs("ownerA"), "campaigns"), { ...newBrandCampaign("ownerA"), scope: "global" }));
  });
  test("owner cannot fake stats/sentAt", async () => {
    await assertFails(addDoc(collection(fs("ownerA"), "campaigns"), { ...newBrandCampaign("ownerA"), stats: { sent: 1000, opened: 999 } }));
  });
  test("cannot edit a sent campaign", async () => {
    await assertSucceeds(updateDoc(doc(fs("ownerA"), "campaigns/campA"), { title: "معدّل" }));
    await assertFails(updateDoc(doc(fs("ownerA"), "campaigns/campAsent"), { title: "معدّل" }));
  });
  test("brand campaign must be short, valid, and sent now", async () => {
    const c = (extra: object) => addDoc(collection(fs("ownerA"), "campaigns"), { ...newBrandCampaign("ownerA"), ...extra });
    await assertSucceeds(c({ segment: { type: "nearReward" } }));
    await assertFails(c({ title: "x".repeat(66) }));
    await assertFails(c({ body: "x".repeat(181) }));
    await assertFails(c({ segment: { type: "vip" } }));
    await assertFails(c({ segment: { type: "inactive" } }));
    await assertFails(c({ status: "sent" }));
    await assertFails(c({ scheduledAt: new Date(Date.now() + 86400000) }));
    await assertFails(c({ createdBy: "someoneElse" }));
  });
  test("cannot edit a campaign the function already handled", async () => {
    await assertFails(updateDoc(doc(fs("ownerA"), "campaigns/campAfailed"), { title: "معدّل" }));
  });
  test("customer cannot create campaign", async () => {
    await assertFails(addDoc(collection(fs("customer"), "campaigns"), newBrandCampaign("cust1")));
  });
});

// ===================== notificationLog =====================
describe("notificationLog", () => {
  matrix("read", ["admin"], (w) => getDoc(doc(fs(w), "notificationLog/cust1_brandA_2026-12-15")));
  matrix("write (nobody)", [], (w) =>
    setDoc(doc(fs(w), "notificationLog/cust1_brandA_2026-12-16"), { uid: "cust1" })
  );
});

// ===================== unknown collections =====================
describe("unknown collections", () => {
  matrix("read/write anything else", [], (w) => setDoc(doc(fs(w), "random/doc"), { a: 1 }));
});
