// أول super_admin على المشروع الحقيقي (لوحة الأدمن مابتعملش أدمن لنفسها).
//
//   gcloud auth application-default login        (مرة واحدة، بحساب صاحب مشروع Firebase)
//   node functions/scripts/make-admin.mjs --project <project-id> --email you@example.com [--name "اسمك"]
//
// لو الإيميل ملوش حساب بيتعمل، وبيطبع لينك تعيين الباسورد. لو له حساب بيتحوّل لأدمن.
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue } from "firebase-admin/firestore";

const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const projectId = arg("project");
const email = arg("email")?.trim().toLowerCase();
const name = arg("name") ?? "مدير السيستم";

if (!projectId || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error("الاستخدام: node functions/scripts/make-admin.mjs --project <project-id> --email you@example.com [--name \"اسمك\"]");
  process.exit(1);
}
if (projectId.startsWith("demo-") && !process.env.FIRESTORE_EMULATOR_HOST) {
  console.error("المشروع demo-* موجود على الـ Emulator بس. شغّل الـ Emulator الأول أو اكتب الـ project id الحقيقي.");
  process.exit(1);
}

initializeApp({ projectId, ...(process.env.FIRESTORE_EMULATOR_HOST ? {} : { credential: applicationDefault() }) });
const auth = getAuth();
const db = getFirestore();

let user;
let created = false;
try {
  user = await auth.getUserByEmail(email);
} catch (e) {
  if (e.code !== "auth/user-not-found") throw e;
  user = await auth.createUser({ email, displayName: name, emailVerified: false });
  created = true;
}

const role = user.customClaims?.role;
if (role && role !== "super_admin") {
  console.error(`الإيميل ده عنده حساب بدور ${role}. استخدم إيميل تاني للأدمن.`);
  process.exit(1);
}

await auth.setCustomUserClaims(user.uid, { role: "super_admin" });
await db.doc(`users/${user.uid}`).set(
  { name: user.displayName ?? name, email, role: "super_admin", ...(created ? { createdAt: FieldValue.serverTimestamp() } : {}) },
  { merge: true },
);

console.log(`✓ ${email} بقى super_admin على ${projectId}`);
if (created) {
  const link = await auth.generatePasswordResetLink(email);
  console.log("افتح اللينك ده عشان تحط الباسورد، وبعدها ادخل على /dashboard:");
  console.log(link);
} else {
  console.log("لو كنت داخل على اللوحة، اعمل خروج ودخول تاني عشان الصلاحية تتطبّق.");
}
process.exit(0);
