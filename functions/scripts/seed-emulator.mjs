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
    ownerId: "demo-owner-2",
    createdAt: Timestamp.now(),
  },
};

const branches = [
  { id: "demo-downtown", brandId: "demo-bunn", name: "وسط البلد", address: "شارع طلعت حرب، القاهرة", lat: 30.0444, lng: 31.2357, token: "demo-downtown" },
  { id: "demo-zamalek", brandId: "demo-bunn", name: "الزمالك", address: "شارع 26 يوليو، الزمالك", lat: 30.0626, lng: 31.2197, token: "demo-zamalek" },
  { id: "demo-mint-maadi", brandId: "demo-mint", name: "المعادي", address: "شارع 9، المعادي", lat: 29.9602, lng: 31.2569, token: "demo-mint-maadi" },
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
    subscription: { plan: "basic", paid: true, startDate: Timestamp.now(), endDate: Timestamp.fromMillis(Date.now() + year), graceDays: 7 },
  });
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
  { uid: "demo-admin", email: "admin@demo.test", name: "Super Admin", claims: { role: "super_admin" } },
];
try {
  for (const s of staff) {
    await auth.deleteUser(s.uid).catch(() => {});
    await auth.createUser({ uid: s.uid, email: s.email, password: DEMO_STAFF_PASSWORD, displayName: s.name });
    await auth.setCustomUserClaims(s.uid, s.claims);
    await db.doc(`users/${s.uid}`).set({
      name: s.name, email: s.email, role: s.claims.role, brandIds: s.claims.brandIds ?? [],
      fcmTokens: [], notificationsOptIn: false, createdAt: Timestamp.now(),
    });
  }
  console.log(`✓ staff accounts (password: ${DEMO_STAFF_PASSWORD})`);
  for (const s of staff) console.log(`  ${s.email}  → ${s.claims.role}`);
} catch (e) {
  console.log("! Auth emulator not running: skipped staff accounts", e.code ?? e.message);
}
