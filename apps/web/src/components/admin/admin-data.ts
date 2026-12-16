"use client";

import { collection, doc, limit, onSnapshot, orderBy, query, where, type Timestamp } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { as, db, liveQuery, useLive, type BranchDoc, type BranchPrivateDoc, type CardDoc, type CampaignDoc } from "@/components/dashboard/data";
import { firebaseClient } from "@/lib/firebase-client";

/** بيانات لوحة الأدمن (super_admin بيقرا كل حاجة حسب firestore.rules) */

const EMPTY: never[] = [];

export interface PrivateRow extends BranchPrivateDoc {
  id: string;
}

export interface AlertDoc {
  id: string;
  type: "expiring" | "suspended";
  branchId: string;
  brandId: string;
  branchName: string;
  brandName: string;
  daysLeft?: number;
  endDate: Timestamp;
  resolved: boolean;
  createdAt: Timestamp;
}

export interface PaymentDoc {
  id: string;
  amount: number;
  months: number;
  note: string;
  recordedBy: string;
  periodStart: Timestamp;
  periodEnd: Timestamp;
  createdAt: Timestamp;
}

export interface UserDoc {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  photoUrl?: string;
  role: string;
  notificationsOptIn?: boolean;
  createdAt?: Timestamp;
}

export interface GlobalCampaignDoc extends Omit<CampaignDoc, "brandId" | "status"> {
  scope: "global" | "brand";
  brandId?: string | null;
  image?: string;
  link?: string;
  scheduledAt?: Timestamp;
  status?: "scheduled" | "sent" | "failed";
}

export function useAllBranches() {
  return useLive<BranchDoc[]>("all", liveQuery(collection(db(), "branches"), as<BranchDoc>), EMPTY);
}

export function useAllPrivate() {
  return useLive<PrivateRow[]>("all", liveQuery(collection(db(), "branchPrivate"), as<PrivateRow>), EMPTY);
}

export function useOpenAlerts() {
  return useLive<AlertDoc[]>(
    "open",
    liveQuery(query(collection(db(), "adminAlerts"), where("resolved", "==", false), orderBy("createdAt", "desc"), limit(100)), as<AlertDoc>),
    EMPTY,
  );
}

export function usePayments(branchId: string | null) {
  return useLive<PaymentDoc[]>(
    branchId,
    liveQuery(query(collection(db(), "branchPrivate", branchId ?? "-", "payments"), orderBy("createdAt", "desc")), as<PaymentDoc>),
    EMPTY,
  );
}

export function useUser(uid: string | null) {
  return useLive<UserDoc | null>(uid, (set, fail) => onSnapshot(doc(db(), "users", uid!), (s) => set(s.exists() ? as<UserDoc>(s.id, s.data()) : null), fail), null);
}

/** أقصى عدد بنجيبه في جدول العملاء (أكتر من كده محتاج بحث من السيرفر) */
export const ALL_CUSTOMERS_LIMIT = 5000;

export function useAllCustomers() {
  return useLive<UserDoc[]>(
    "customers",
    liveQuery(query(collection(db(), "users"), where("role", "==", "customer"), limit(ALL_CUSTOMERS_LIMIT)), as<UserDoc>),
    EMPTY,
  );
}

export function useAllCards() {
  return useLive<CardDoc[]>("cards", liveQuery(query(collection(db(), "cards"), limit(ALL_CUSTOMERS_LIMIT * 3)), as<CardDoc>), EMPTY);
}

export function useGlobalCampaigns() {
  return useLive<GlobalCampaignDoc[]>(
    "global",
    liveQuery(query(collection(db(), "campaigns"), where("scope", "==", "global"), orderBy("createdAt", "desc"), limit(50)), as<GlobalCampaignDoc>),
    EMPTY,
  );
}

// ---------------------------------------------------------------------------
// Callables (functions/src/admin/admin.ts)
// ---------------------------------------------------------------------------

export interface StaffResult {
  uid: string;
  email: string;
  created: boolean;
  setupLink?: string;
}

export function callAdmin<I, O>(name: string) {
  return async (input: I): Promise<O> => (await httpsCallable<I, O>(firebaseClient().functions, name)(input)).data;
}

export const ADMIN_ERRORS: Record<string, string> = {
  INVALID_INPUT: "في بيانات ناقصة أو غلط. راجع الحقول.",
  BRAND_NOT_FOUND: "البراند مش موجود.",
  BRANCH_NOT_FOUND: "الفرع مش موجود.",
  ROLE_CONFLICT: "الإيميل ده تبع حساب بدور تاني (أدمن أو مدير فرع أو صاحب براند). استخدم إيميل تاني.",
  PERMISSION_DENIED: "الحساب ده مش أدمن.",
};
export function adminErrorText(e: unknown): string {
  const code = (e as { details?: { code?: string } })?.details?.code;
  return (code && ADMIN_ERRORS[code]) ?? "حصلت مشكلة. اتأكد من النت وجرّب تاني.";
}

/** "افتح كأدمن": بنختار الفرع في لوحة البراند قبل ما نفتحها */
export function preselectBranch(brandId: string, branchId: string) {
  localStorage.setItem(`dash.branch.${brandId}`, branchId);
  window.dispatchEvent(new Event("local-pref"));
}
