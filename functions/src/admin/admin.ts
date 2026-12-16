import { randomBytes } from "node:crypto";
import { getAuth, type Auth } from "firebase-admin/auth";
import { FieldValue, GeoPoint, getFirestore, Timestamp, type Firestore } from "firebase-admin/firestore";
import { HttpsError, onCall, type CallableRequest } from "firebase-functions/v2/https";

import { geohash, isValidLatLng } from "../lib/geo.js";
import { DEFAULT_TEMPLATES } from "../nearby/onNearBranch.js";
import type { Brand, Branch, BranchPrivate } from "../models.js";

/**
 * لوحة الأدمن (برومبت 9): إنشاء البراندات والفروع، حسابات الموظفين، والمدفوعات.
 * كلها super_admin بس، وبتتعمل هنا عشان محتاجة Admin SDK (Auth + Custom Claims).
 */

export type AdminErrorCode =
  | "PERMISSION_DENIED"
  | "INVALID_INPUT"
  | "BRAND_NOT_FOUND"
  | "BRANCH_NOT_FOUND"
  | "ROLE_CONFLICT";

export class AdminError extends Error {
  constructor(public code: AdminErrorCode) {
    super(code);
  }
}

const COLOR = /^#[0-9A-Fa-f]{6}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const DEFAULT_GRACE_DAYS = 3;
const DEFAULT_HOURS = Object.fromEntries(
  ["sat", "sun", "mon", "tue", "wed", "thu", "fri"].map((d) => [d, { open: "09:00", close: "23:00" }]),
);

type Obj = Record<string, unknown>;
const obj = (d: unknown): Obj => (d && typeof d === "object" ? (d as Obj) : {});
function str(v: unknown, max: number, min = 1): string {
  if (typeof v !== "string") throw new AdminError("INVALID_INPUT");
  const s = v.trim();
  if (s.length < min || s.length > max) throw new AdminError("INVALID_INPUT");
  return s;
}
function int(v: unknown, min: number, max: number): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) throw new AdminError("INVALID_INPUT");
  return v;
}
function id(v: unknown): string {
  const s = str(v, 128);
  if (s.includes("/")) throw new AdminError("INVALID_INPUT");
  return s;
}

/** endDate جديد = (endDate الحالي أو النهارده، أيهم أبعد) + عدد شهور */
export function extendEnd(currentEnd: Date | undefined, months: number, now: Date): { from: Date; to: Date } {
  const from = currentEnd && currentEnd > now ? currentEnd : now;
  const to = new Date(from);
  to.setUTCMonth(to.getUTCMonth() + months);
  return { from, to };
}

export const newQrToken = () => randomBytes(16).toString("base64url");

// ---------------------------------------------------------------------------
// حسابات الموظفين
// ---------------------------------------------------------------------------

export interface StaffInput {
  email: string;
  name: string;
  role: "brand_owner" | "branch_manager";
  brandId: string;
  branchId?: string;
}

export interface StaffResult {
  uid: string;
  email: string;
  created: boolean;
  /** لينك يحط بيه الموظف الجديد الباسورد بتاعه (الأدمن بيبعتهوله) */
  setupLink?: string;
}

export function parseStaff(d: unknown, role: StaffInput["role"], brandId: string, branchId?: string): StaffInput {
  const o = obj(d);
  const email = str(o.email, 200).toLowerCase();
  if (!EMAIL.test(email)) throw new AdminError("INVALID_INPUT");
  return { email, name: str(o.name, 80), role, brandId, ...(branchId ? { branchId } : {}) };
}

/**
 * بيعمل الحساب لو مش موجود، أو بيضيف البراند/الفرع لصلاحياته لو موجود بنفس الدور.
 * مابنغيّرش دور حد موجود (أدمن أو عميل أو دور تاني) عشان مانكسرش صلاحيات شغالة.
 */
export async function upsertStaff(auth: Auth, db: Firestore, input: StaffInput): Promise<StaffResult> {
  let user;
  let created = false;
  try {
    user = await auth.getUserByEmail(input.email);
  } catch (e) {
    if ((e as { code?: string }).code !== "auth/user-not-found") throw e;
    user = await auth.createUser({ email: input.email, displayName: input.name, emailVerified: false });
    created = true;
  }
  const claims = (user.customClaims ?? {}) as { role?: string; brandIds?: string[]; branchIds?: string[] };
  if (claims.role && claims.role !== input.role) throw new AdminError("ROLE_CONFLICT");

  const brandIds = [...new Set([...(claims.brandIds ?? []), input.brandId])];
  const next: Record<string, unknown> = { role: input.role, brandIds };
  if (input.role === "branch_manager") next.branchIds = [...new Set([...(claims.branchIds ?? []), input.branchId!])];
  await auth.setCustomUserClaims(user.uid, next);

  await db.doc(`users/${user.uid}`).set(
    {
      name: user.displayName ?? input.name,
      email: input.email,
      ...next,
      fcmTokens: [],
      notificationsOptIn: false,
      ...(created ? { createdAt: FieldValue.serverTimestamp() } : { updatedAt: FieldValue.serverTimestamp() }),
    },
    { merge: true },
  );

  const setupLink = created ? await auth.generatePasswordResetLink(input.email) : undefined;
  return { uid: user.uid, email: input.email, created, ...(setupLink ? { setupLink } : {}) };
}

// ---------------------------------------------------------------------------
// براند جديد
// ---------------------------------------------------------------------------

export async function createBrandLogic(auth: Auth, db: Firestore, data: unknown) {
  const d = obj(data);
  const name = str(d.name, 80);
  const primaryColor = str(d.primaryColor, 7);
  const accentColor = str(d.accentColor, 7);
  if (!COLOR.test(primaryColor) || !COLOR.test(accentColor)) throw new AdminError("INVALID_INPUT");
  const stampsRequired = int(d.stampsRequired, 3, 30);
  const rewardTitle = str(d.rewardTitle, 40);

  const ref = db.collection("brands").doc();
  const owner = parseStaff(d.owner, "brand_owner", ref.id);
  const brand: Omit<Brand, "createdAt"> & { createdAt: FieldValue } = {
    name,
    logo: "",
    theme: { primaryColor, accentColor, cardBackground: primaryColor, stampIcon: "cup" },
    reward: { stampsRequired, rewardTitle },
    notificationTemplates: DEFAULT_TEMPLATES,
    ownerId: "",
    createdAt: FieldValue.serverTimestamp(),
  };
  await ref.set(brand);
  const staff = await upsertStaff(auth, db, owner);
  await ref.update({ ownerId: staff.uid });
  return { brandId: ref.id, owner: staff };
}

/** تعيين صاحب لبراند موجود (أو تغييره) */
export async function setBrandOwnerLogic(auth: Auth, db: Firestore, data: unknown) {
  const d = obj(data);
  const brandId = id(d.brandId);
  const ref = db.doc(`brands/${brandId}`);
  if (!(await ref.get()).exists) throw new AdminError("BRAND_NOT_FOUND");
  const staff = await upsertStaff(auth, db, parseStaff(d.owner, "brand_owner", brandId));
  await ref.update({ ownerId: staff.uid });
  return { owner: staff };
}

// ---------------------------------------------------------------------------
// فرع جديد
// ---------------------------------------------------------------------------

export async function createBranchLogic(auth: Auth, db: Firestore, data: unknown, adminUid: string, now = new Date()) {
  const d = obj(data);
  const brandId = id(d.brandId);
  const brandSnap = await db.doc(`brands/${brandId}`).get();
  if (!brandSnap.exists) throw new AdminError("BRAND_NOT_FOUND");
  const name = str(d.name, 60);
  const address = str(d.address, 160);
  if (!isValidLatLng(d.lat, d.lng)) throw new AdminError("INVALID_INPUT");
  const lat = d.lat as number;
  const lng = d.lng as number;
  const radiusMeters = d.radiusMeters === undefined ? 300 : int(d.radiusMeters, 50, 2000);
  const months = int(d.months, 1, 24);
  const graceDays = d.graceDays === undefined ? DEFAULT_GRACE_DAYS : int(d.graceDays, 0, 30);
  const plan = d.plan === undefined ? "basic" : str(d.plan, 30);
  const amount = d.amount === undefined ? 0 : int(d.amount, 0, 10_000_000);

  const ref = db.collection("branches").doc();
  const manager = d.manager ? parseStaff(d.manager, "branch_manager", brandId, ref.id) : null;
  const { from, to } = extendEnd(undefined, months, now);

  const branch: Branch = {
    brandId,
    name,
    address,
    location: new GeoPoint(lat, lng),
    geohash: geohash(lat, lng),
    radiusMeters,
    openingHours: DEFAULT_HOURS,
    isActive: true,
  };
  const priv: BranchPrivate = {
    brandId,
    qrToken: newQrToken(),
    subscription: {
      plan,
      startDate: Timestamp.fromDate(from),
      endDate: Timestamp.fromDate(to),
      paid: amount > 0,
      graceDays,
      ...(amount > 0 ? { lastPaymentAt: Timestamp.fromDate(now) } : {}),
    },
  };
  const batch = db.batch();
  batch.set(ref, branch);
  batch.set(db.doc(`branchPrivate/${ref.id}`), priv);
  if (amount > 0) {
    batch.set(db.collection(`branchPrivate/${ref.id}/payments`).doc(), {
      amount, months, periodStart: Timestamp.fromDate(from), periodEnd: Timestamp.fromDate(to),
      note: "أول اشتراك", recordedBy: adminUid, createdAt: Timestamp.fromDate(now),
    });
  }
  await batch.commit();

  const staff = manager ? await upsertStaff(auth, db, manager) : null;
  return { branchId: ref.id, qrToken: priv.qrToken, endDate: to.getTime(), ...(staff ? { manager: staff } : {}) };
}

/** مدير لفرع موجود */
export async function addManagerLogic(auth: Auth, db: Firestore, data: unknown) {
  const d = obj(data);
  const branchId = id(d.branchId);
  const snap = await db.doc(`branches/${branchId}`).get();
  if (!snap.exists) throw new AdminError("BRANCH_NOT_FOUND");
  const brandId = (snap.data() as Branch).brandId;
  return { manager: await upsertStaff(auth, db, parseStaff(d.manager, "branch_manager", brandId, branchId)) };
}

// ---------------------------------------------------------------------------
// المدفوعات
// ---------------------------------------------------------------------------

/** تسجيل دفعة: بتمد الاشتراك وبترجّع الفرع شغال لو كان متوقف بسبب الاشتراك */
export async function recordPaymentLogic(db: Firestore, data: unknown, adminUid: string, now = new Date()) {
  const d = obj(data);
  const branchId = id(d.branchId);
  const amount = int(d.amount, 1, 10_000_000);
  const months = int(d.months, 1, 24);
  const note = d.note === undefined || d.note === "" ? "" : str(d.note, 200);

  const privRef = db.doc(`branchPrivate/${branchId}`);
  const branchRef = db.doc(`branches/${branchId}`);
  const result = await db.runTransaction(async (tx) => {
    const [privSnap, branchSnap] = await Promise.all([tx.get(privRef), tx.get(branchRef)]);
    if (!privSnap.exists || !branchSnap.exists) throw new AdminError("BRANCH_NOT_FOUND");
    const priv = privSnap.data() as BranchPrivate;
    const branch = branchSnap.data() as Branch;
    const { from, to } = extendEnd(priv.subscription?.endDate?.toDate(), months, now);

    tx.set(privRef.collection("payments").doc(), {
      amount, months, note, recordedBy: adminUid,
      periodStart: Timestamp.fromDate(from), periodEnd: Timestamp.fromDate(to), createdAt: Timestamp.fromDate(now),
    });
    tx.update(privRef, {
      "subscription.endDate": Timestamp.fromDate(to),
      "subscription.paid": true,
      "subscription.lastPaymentAt": Timestamp.fromDate(now),
      ...(priv.subscription?.startDate ? {} : { "subscription.startDate": Timestamp.fromDate(from) }),
    });
    // الفرع اتوقف بسبب الاشتراك بس (مش يدوي) → يرجع شغال
    const reactivated = !branch.isActive && branch.suspendedForSubscription === true;
    if (reactivated) tx.update(branchRef, { isActive: true, suspendedForSubscription: FieldValue.delete() });
    return { endDate: to.getTime(), reactivated };
  });

  // التنبيهات المفتوحة للفرع ده خلاص اتحلّت
  const open = await db.collection("adminAlerts").where("branchId", "==", branchId).where("resolved", "==", false).get();
  if (!open.empty) {
    const batch = db.batch();
    open.docs.forEach((a) => batch.update(a.ref, { resolved: true, resolvedAt: Timestamp.fromDate(now) }));
    await batch.commit();
  }
  return result;
}

// ---------------------------------------------------------------------------
// Callables
// ---------------------------------------------------------------------------

const CODES: Record<AdminErrorCode, "permission-denied" | "invalid-argument" | "not-found" | "failed-precondition"> = {
  PERMISSION_DENIED: "permission-denied",
  INVALID_INPUT: "invalid-argument",
  BRAND_NOT_FOUND: "not-found",
  BRANCH_NOT_FOUND: "not-found",
  ROLE_CONFLICT: "failed-precondition",
};

function adminCall<T>(fn: (req: CallableRequest, uid: string) => Promise<T>) {
  return onCall(async (req) => {
    if (!req.auth || req.auth.token.role !== "super_admin") throw new HttpsError("permission-denied", "PERMISSION_DENIED", { code: "PERMISSION_DENIED" });
    try {
      return await fn(req, req.auth.uid);
    } catch (e) {
      if (e instanceof AdminError) throw new HttpsError(CODES[e.code], e.code, { code: e.code });
      throw e;
    }
  });
}

export const adminCreateBrand = adminCall((req) => createBrandLogic(getAuth(), getFirestore(), req.data));
export const adminSetBrandOwner = adminCall((req) => setBrandOwnerLogic(getAuth(), getFirestore(), req.data));
export const adminCreateBranch = adminCall((req, uid) => createBranchLogic(getAuth(), getFirestore(), req.data, uid));
export const adminAddManager = adminCall((req) => addManagerLogic(getAuth(), getFirestore(), req.data));
export const adminRecordPayment = adminCall((req, uid) => recordPaymentLogic(getFirestore(), req.data, uid));

