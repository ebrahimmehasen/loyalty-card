// داتا تجريبية للـ Emulator (مش للإنتاج).
// تشغيل: والـ Emulator شغال →  npm --prefix functions run seed
import { initializeApp } from "firebase-admin/app";
import { getFirestore, GeoPoint, Timestamp } from "firebase-admin/firestore";

process.env.FIRESTORE_EMULATOR_HOST ??= "127.0.0.1:8080";
if (!process.env.FIRESTORE_EMULATOR_HOST.match(/^(127\.0\.0\.1|localhost)/)) {
  throw new Error("Refusing to seed a non-emulator Firestore");
}
initializeApp({ projectId: process.env.GCLOUD_PROJECT ?? "demo-loyalty" });
const db = getFirestore();

const year = 365 * 24 * 60 * 60 * 1000;
const templates = {
  normal: { title: "☕ إنت قريب من {brandName}!", body: "فرع {branchName} على بُعد خطوات منك. اطلب من المنيو في التطبيق واكسب نقطتين بدل نقطة 🎁" },
  nearReward: { title: "فاضلك {remaining} نقط على {rewardTitle} ☕", body: "فرع {branchName} جنبك دلوقتي، عدّي علينا!" },
  winback: { title: "وحشتنا يا {firstName} 👋", body: "إنت قريب من فرع {branchName}. اطلب أونلاين وخد النقط ×2." },
};

const brands = {
  "demo-bunn": {
    name: "كافيه البُن",
    logo: "",
    theme: { primaryColor: "#6B4226", accentColor: "#E8A33D", cardBackground: "#6B4226", stampIcon: "cup" },
    reward: { stampsRequired: 10, rewardTitle: "مشروب مجاني" },
    notificationTemplates: templates,
    ownerId: "demo-owner-bunn",
    createdAt: Timestamp.now(),
  },
  "demo-mint": {
    name: "نعناع",
    logo: "",
    theme: { primaryColor: "#1F6F5C", accentColor: "#F4D35E", cardBackground: "#1F6F5C", stampIcon: "star" },
    reward: { stampsRequired: 8, rewardTitle: "حلوى مجانية" },
    notificationTemplates: templates,
    ownerId: "demo-owner-mint",
    createdAt: Timestamp.now(),
  },
};

// حالات اشتراك مختلفة عشان لوحة الأدمن (برومبت 9): وسط البلد سنة، الزمالك فاضله 3 أيام،
// المعادي خلص من 10 أيام وفترة السماح 3 (أول فحص يومي هيوقفه).
const DAY = 24 * 60 * 60 * 1000;
const branches = [
  { id: "demo-downtown", brandId: "demo-bunn", name: "وسط البلد", address: "شارع طلعت حرب، القاهرة", lat: 30.0444, lng: 31.2357, token: "demo-downtown", endIn: year, grace: 7 },
  { id: "demo-zamalek", brandId: "demo-bunn", name: "الزمالك", address: "شارع 26 يوليو، الزمالك", lat: 30.0626, lng: 31.2197, token: "demo-zamalek", endIn: 3 * DAY, grace: 7 },
  { id: "demo-mint-maadi", brandId: "demo-mint", name: "المعادي", address: "شارع 9، المعادي", lat: 29.9602, lng: 31.2569, token: "demo-mint-maadi", endIn: -10 * DAY, grace: 3 },
];

const week = (open, close) => Object.fromEntries(["sat", "sun", "mon", "tue", "wed", "thu", "fri"].map((d) => [d, { open, close }]));
// البُن بيعدّي نص الليل (7 الصبح لـ 2 بالليل)، نعناع 9 لـ 11
const hoursFor = (brandId) => (brandId === "demo-bunn" ? week("07:00", "02:00") : week("09:00", "23:00"));

const batch = db.batch();
for (const [id, b] of Object.entries(brands)) batch.set(db.doc(`brands/${id}`), b);
for (const b of branches) {
  batch.set(db.doc(`branches/${b.id}`), {
    brandId: b.brandId, name: b.name, address: b.address,
    location: new GeoPoint(b.lat, b.lng), geohash: "", radiusMeters: 300, openingHours: hoursFor(b.brandId), isActive: true,
  });
  batch.set(db.doc(`branchPrivate/${b.id}`), {
    brandId: b.brandId, qrToken: b.token,
    subscription: {
      plan: "basic", paid: b.endIn > 0, startDate: Timestamp.fromMillis(Date.now() - 30 * DAY),
      endDate: Timestamp.fromMillis(Date.now() + b.endIn), graceDays: b.grace,
      lastPaymentAt: Timestamp.fromMillis(Date.now() - 30 * DAY),
    },
  });
  // سجل مدفوعات
  batch.set(db.doc(`branchPrivate/${b.id}/payments/demo-first`), {
    amount: 1500, months: 3, note: "أول اشتراك", recordedBy: "demo-admin",
    periodStart: Timestamp.fromMillis(Date.now() - 120 * DAY), periodEnd: Timestamp.fromMillis(Date.now() - 30 * DAY),
    createdAt: Timestamp.fromMillis(Date.now() - 120 * DAY),
  });
  if (b.id === "demo-downtown") {
    batch.set(db.doc(`branchPrivate/${b.id}/payments/demo-renewal`), {
      amount: 5000, months: 12, note: "تجديد سنوي — تحويل بنكي", recordedBy: "demo-admin",
      periodStart: Timestamp.fromMillis(Date.now() - 30 * DAY), periodEnd: Timestamp.fromMillis(Date.now() + year),
      createdAt: Timestamp.fromMillis(Date.now() - 30 * DAY),
    });
  }
}
await batch.commit();
console.log("✓ seeded", Object.keys(brands).length, "brands,", branches.length, "branches");

// ---------------------------------------------------------------------------
// المنيو (نفس المنيو لكل فروع البراند). سعر بالجنيه.
// ---------------------------------------------------------------------------
const menus = {
  "demo-bunn": [
    { id: "hot", name: "مشروبات سخنة", items: [
      ["espresso", "إسبريسو", "شوت مركّز من بُن محمّص طازة", 35],
      ["latte", "لاتيه", "إسبريسو ولبن مبخّر وطبقة رغوة خفيفة", 55],
      ["cappuccino", "كابتشينو", "إسبريسو ولبن ورغوة كتير", 55],
      ["turkish", "قهوة تركي", "مظبوط أو زيادة أو سادة، قولنا في الملاحظات", 30],
      ["hot-choc", "هوت شوكليت", "شوكولاتة بلجيكي ولبن", 60, false],
    ]},
    { id: "cold", name: "مشروبات ساقعة", items: [
      ["iced-latte", "آيس لاتيه", "لاتيه على تلج", 60],
      ["cold-brew", "كولد برو", "بُن منقوع 18 ساعة", 65],
      ["lemon-mint", "ليمون بالنعناع", "فريش", 40],
    ]},
    { id: "bakery", name: "مخبوزات", items: [
      ["croissant", "كرواسون زبدة", "", 45],
      ["choc-croissant", "كرواسون شوكولاتة", "", 50],
      ["cookie", "كوكيز", "شوكولاتة وبندق", 35],
    ]},
  ],
  "demo-mint": [
    { id: "desserts", name: "حلويات", items: [
      ["basbousa", "بسبوسة بالقشطة", "", 45],
      ["konafa", "كنافة بالمانجا", "", 70],
      ["umm-ali", "أم علي", "بالمكسرات", 60],
    ]},
    { id: "drinks", name: "مشروبات", items: [
      ["mint-tea", "شاي بالنعناع", "", 20],
      ["sahlab", "سحلب", "بالمكسرات وجوز الهند", 45],
    ]},
  ],
};
const menuBatch = db.batch();
let itemCount = 0;
for (const b of branches) {
  menus[b.brandId].forEach((cat, ci) => {
    menuBatch.set(db.doc(`menus/${b.id}/categories/${cat.id}`), { name: cat.name, order: ci, isAvailable: true });
    cat.items.forEach(([id, name, description, price, isAvailable = true], ii) => {
      menuBatch.set(db.doc(`menus/${b.id}/items/${id}`), { categoryId: cat.id, name, description, price, isAvailable, order: ii });
      itemCount++;
    });
  });
}
await menuBatch.commit();
console.log("✓ menus:", itemCount, "items");
for (const b of branches) console.log(`  /s/${b.token}  → ${b.name} (${b.lat}, ${b.lng})`);

// ---------------------------------------------------------------------------
// عملاء وزيارات وطلبات تجريبية لكافيه البُن (للوحة الفرع: الأرقام والرسم والجداول)
// ---------------------------------------------------------------------------
const now = Date.now();
let seedRand = 7;
const rand = () => ((seedRand = (seedRand * 16807) % 2147483647) / 2147483647);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const names = ["أحمد سمير", "منى علي", "كريم حسن", "سارة محمود", "يوسف عادل", "نور الهدى", "عمر خالد", "هبة مصطفى",
  "محمد طارق", "ريم إبراهيم", "علي جمال", "دينا فؤاد", "مازن شريف", "ملك أشرف"];
const bunnBranches = branches.filter((b) => b.brandId === "demo-bunn");
const custBatch = db.batch();
let eventCount = 0;
names.forEach((name, i) => {
  const uid = `demo-cust-${i + 1}`;
  const phone = `+2010${String(10000000 + i * 1234567).slice(0, 8)}`;
  // 3 عملاء سجّلوا النهارده، والباقي على مدار شهرين
  const joinedAgo = i < 3 ? 0 : 3 + Math.floor(rand() * 60);
  const joinedBranch = i % 3 === 0 ? bunnBranches[1] : bunnBranches[0];
  const joinedAt = now - joinedAgo * DAY - Math.floor(rand() * 6) * 3600 * 1000;
  // زيارات: آخر زيارة من 0 لـ 40 يوم (فيه غايبين)
  const visits = i < 3 ? 1 : 1 + Math.floor(rand() * 9);
  const lastAgo = i < 3 ? 0 : i % 5 === 0 ? 20 + Math.floor(rand() * 20) : Math.floor(rand() * 7);
  let stamps = 0;
  let lastStampAt = joinedAt;
  for (let v = 0; v < visits; v++) {
    const at = Math.max(joinedAt, now - (lastAgo + (visits - 1 - v) * 2) * DAY - Math.floor(rand() * 8) * 3600 * 1000);
    const branch = v === 0 ? joinedBranch : pick(bunnBranches);
    const isOrder = v > 0 && rand() < 0.25;
    custBatch.set(db.collection("stampEvents").doc(), {
      cardId: `demo-bunn_${uid}`, brandId: "demo-bunn", uid, branchId: branch.id, branchName: branch.name,
      type: isOrder ? "order" : "scan", points: isOrder ? 2 : 1, createdAt: Timestamp.fromMillis(at),
    });
    stamps += isOrder ? 2 : 1;
    lastStampAt = Math.max(lastStampAt, at);
    eventCount++;
  }
  // عميل صرف مكافأة
  let rewardsRedeemed = 0;
  if (stamps >= 10) {
    custBatch.set(db.collection("stampEvents").doc(), {
      cardId: `demo-bunn_${uid}`, brandId: "demo-bunn", uid, branchId: "demo-downtown", branchName: "وسط البلد",
      type: "redeem", points: -10, redeemedBy: "demo-mgr-downtown", createdAt: Timestamp.fromMillis(now - 2 * 3600 * 1000),
    });
    stamps -= 10;
    rewardsRedeemed = 1;
    eventCount++;
  }
  custBatch.set(db.doc(`users/${uid}`), {
    name, phone, role: "customer", fcmTokens: [], notificationsOptIn: i % 4 !== 3, createdAt: Timestamp.fromMillis(joinedAt),
  });
  custBatch.set(db.doc(`cards/demo-bunn_${uid}`), {
    brandId: "demo-bunn", uid, customerName: name, customerPhone: phone,
    stamps, totalStampsEver: stamps + rewardsRedeemed * 10, rewardsRedeemed,
    lastStampAt: Timestamp.fromMillis(lastStampAt), lastVisitBranchId: joinedBranch.id,
    joinedAt: Timestamp.fromMillis(joinedAt), joinedBranchId: joinedBranch.id,
    ...(lastAgo === 0 ? { lastScanDate: new Date(now + 2 * 3600 * 1000).toISOString().slice(0, 10) } : {}),
  });
});
// طلبات النهارده في وسط البلد بحالات مختلفة (للـ Kanban)
const orderSpecs = [
  ["pending", 3, [["latte", "لاتيه", 55, 2], ["croissant", "كرواسون", 45, 1]], "من غير سكر لو سمحت"],
  ["pending", 1, [["cold-brew", "كولد برو", 65, 1]]],
  ["accepted", 9, [["cappuccino", "كابتشينو", 55, 1], ["espresso", "إسبريسو", 35, 1]]],
  ["ready", 14, [["iced-latte", "آيس لاتيه", 60, 2]]],
  ["completed", 60, [["turkish", "قهوة تركي", 30, 1]]],
  ["completed", 180, [["latte", "لاتيه", 55, 1]]],
];
orderSpecs.forEach(([status, minsAgo, lines, notes], i) => {
  const uid = `demo-cust-${i + 4}`;
  const at = Timestamp.fromMillis(now - minsAgo * 60 * 1000);
  custBatch.set(db.doc(`orders/demo-order-${i + 1}`), {
    brandId: "demo-bunn", brandName: "كافيه البُن", branchId: "demo-downtown", branchName: "وسط البلد",
    uid, customerName: names[i + 3], customerPhone: `+2011${String(20000000 + i * 777777).slice(0, 8)}`,
    items: lines.map(([itemId, name, price, qty]) => ({ itemId, name, price, qty })),
    total: lines.reduce((s, [, , price, qty]) => s + price * qty, 0),
    status, ...(notes ? { notes } : {}), pointsAwarded: status === "completed",
    statusHistory: [{ status: "pending", at, by: uid }], createdAt: at, updatedAt: at,
  });
});
await custBatch.commit();
console.log("✓ demo customers:", names.length, "cards,", eventCount, "visits,", orderSpecs.length, "orders");

// ---------------------------------------------------------------------------
// حسابات موظفين تجريبية (Auth Emulator بس) — للوحة الفرع وتجربة صرف المكافأة
// الباسورد ده للـ Emulator المحلي بس، مش لأي مشروع حقيقي.
// ---------------------------------------------------------------------------
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= "127.0.0.1:9099";
if (!process.env.FIREBASE_AUTH_EMULATOR_HOST.match(/^(127\.0\.0\.1|localhost)/)) {
  throw new Error("Refusing to create accounts outside the local Auth emulator");
}
const { getAuth } = await import("firebase-admin/auth");
const auth = getAuth();
export const DEMO_STAFF_PASSWORD = "demo-pass-123";
const staff = [
  { uid: "demo-owner-bunn", email: "owner@bunn.demo.test", name: "صاحب كافيه البُن", claims: { role: "brand_owner", brandIds: ["demo-bunn"] } },
  { uid: "demo-mgr-downtown", email: "downtown@bunn.demo.test", name: "مدير وسط البلد", claims: { role: "branch_manager", brandIds: ["demo-bunn"], branchIds: ["demo-downtown"] } },
  { uid: "demo-owner-mint", email: "owner@mint.demo.test", name: "صاحب نعناع", claims: { role: "brand_owner", brandIds: ["demo-mint"] } },
  { uid: "demo-admin", email: "admin@demo.test", name: "Super Admin", claims: { role: "super_admin" } },
];
try {
  for (const s of staff) {
    await auth.deleteUser(s.uid).catch(() => {});
    await auth.createUser({ uid: s.uid, email: s.email, password: DEMO_STAFF_PASSWORD, displayName: s.name });
    await auth.setCustomUserClaims(s.uid, s.claims);
    await db.doc(`users/${s.uid}`).set({
      name: s.name, email: s.email, role: s.claims.role, brandIds: s.claims.brandIds ?? [],
      ...(s.claims.branchIds ? { branchIds: s.claims.branchIds } : {}),
      fcmTokens: [], notificationsOptIn: false, createdAt: Timestamp.now(),
    });
  }
  console.log(`✓ staff accounts (password: ${DEMO_STAFF_PASSWORD})`);
  for (const s of staff) console.log(`  ${s.email}  → ${s.claims.role}`);
} catch (e) {
  console.log("! Auth emulator not running: skipped staff accounts", e.code ?? e.message);
}
