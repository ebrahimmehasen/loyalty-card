// مسح حساب عميل طلب المسح بالإيميل (صفحة /delete-account). نفس منطق زرار "امسح حسابي" في التطبيق.
//
//   npm --prefix functions run build                 (الأمر بيستخدم الكود المتبني في functions/lib)
//   gcloud auth application-default login            (مرة واحدة، بحساب صاحب مشروع Firebase)
//   node functions/scripts/delete-customer.mjs --project <project-id> --phone 01012345678          ← بيعرض بس
//   node functions/scripts/delete-customer.mjs --project <project-id> --phone 01012345678 --yes    ← بيمسح
//
// بدل --phone ممكن --uid. التخزين الافتراضي <project-id>.firebasestorage.app، وغيّره بـ --bucket لو مختلف.
import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";

const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const usage =
  'الاستخدام: node functions/scripts/delete-customer.mjs --project <project-id> (--phone 010xxxxxxxx | --uid <uid>) [--yes] [--bucket <name>]';

const projectId = arg("project");
const phoneArg = arg("phone");
const uidArg = arg("uid");
const confirmed = process.argv.includes("--yes");
if (!projectId || (!phoneArg && !uidArg) || (phoneArg && uidArg)) {
  console.error(usage);
  process.exit(1);
}
const emulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
if (projectId.startsWith("demo-") && !emulator) {
  console.error("المشروع demo-* موجود على الـ Emulator بس. شغّل الـ Emulator الأول أو اكتب الـ project id الحقيقي.");
  process.exit(1);
}

/** 010… أو 20 10… أو ‎+20 10… ← ‎+2010… (نفس شكل رقم الـ Auth). بيقبل أرقام عربي ومسافات */
function normalizePhone(raw) {
  const d = raw.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660)).replace(/[^\d+]/g, "");
  if (/^\+\d{8,15}$/.test(d)) return d;
  if (/^20(1\d{9})$/.test(d)) return `+${d}`;
  if (/^0(1\d{9})$/.test(d)) return `+20${d.slice(1)}`;
  if (/^1\d{9}$/.test(d)) return `+20${d}`;
  return null;
}

let deleteAccountLogic;
try {
  ({ deleteAccountLogic } = await import("../lib/account/deleteAccount.js"));
} catch {
  console.error("مش لاقي الكود المتبني. شغّل الأول: npm --prefix functions run build");
  process.exit(1);
}

const bucketName = arg("bucket") ?? `${projectId}.firebasestorage.app`;
initializeApp({ projectId, storageBucket: bucketName, ...(emulator ? {} : { credential: applicationDefault() }) });
const auth = getAuth();
const db = getFirestore();

let user;
try {
  if (uidArg) {
    user = await auth.getUser(uidArg);
  } else {
    const phone = normalizePhone(phoneArg);
    if (!phone) {
      console.error(`الرقم "${phoneArg}" مش مفهوم. اكتبه زي 01012345678 أو ‎+201012345678`);
      process.exit(1);
    }
    user = await auth.getUserByPhoneNumber(phone);
  }
} catch (e) {
  if (e.code !== "auth/user-not-found") throw e;
  console.error("مفيش حساب بالرقم ده (يمكن اتمسح قبل كده). مفيش حاجة اتعملت.");
  process.exit(2);
}

const claims = user.customClaims ?? {};
if (claims.role && claims.role !== "customer") {
  console.error(`ده حساب موظف (${claims.role})، مش عميل. حسابات الموظفين بتتقفل من لوحة الأدمن.`);
  process.exit(1);
}

const [profile, cards, orders] = await Promise.all([
  db.doc(`users/${user.uid}`).get(),
  db.collection("cards").where("uid", "==", user.uid).get(),
  db.collection("orders").where("uid", "==", user.uid).get(),
]);
console.log(`العميل: ${profile.get("name") ?? "(من غير اسم)"} · ${user.phoneNumber ?? "-"} · uid ${user.uid}`);
console.log(`كروت: ${cards.size}${cards.size ? ` (${cards.docs.map((d) => `${d.get("brandId")}: ${d.get("stamps") ?? 0} ختم`).join("، ")})` : ""} · طلبات: ${orders.size}`);

if (!confirmed) {
  console.log("\nمفيش حاجة اتمسحت. لو ده العميل الصح، شغّل نفس الأمر وزوّد --yes");
  process.exit(0);
}

try {
  const r = await deleteAccountLogic(db, user.uid, claims, {
    auth,
    removeFiles: (uid) => getStorage().bucket().deleteFiles({ prefix: `users/${uid}/` }),
  });
  console.log(
    `✓ اتمسح: ${r.cards} كارت، ${r.redeemCodes} كود صرف، ${r.notificationLog} سجل قرب، والصور وحساب الدخول.` +
      ` واتشال الاسم والرقم من ${r.orders} طلب و${r.stampEvents} زيارة.`,
  );
  console.log("ابعت للعميل إن حسابه اتمسح.");
} catch (e) {
  if (e?.code === "OPEN_ORDERS") {
    console.error("العميل عنده طلب لسه شغال (pending/accepted/ready). خلّي الفرع يخلّصه أو يلغيه، وبعدين جرّب تاني.");
    process.exit(1);
  }
  throw e;
}
process.exit(0);
