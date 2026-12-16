import type { Timestamp } from "firebase/firestore";
import { cairoDate, DAY_MS } from "./cairo";

/**
 * حالة اشتراك الفرع — نفس المنطق في functions/src/admin/subscriptions.ts (subscriptionState).
 * expiring = فاضل 7 أيام أو أقل، grace = خلص بس لسه في فترة السماح.
 */
export type SubscriptionState = "active" | "expiring" | "grace" | "expired";

export interface Subscription {
  plan: string;
  startDate?: Timestamp;
  endDate?: Timestamp;
  paid: boolean;
  lastPaymentAt?: Timestamp;
  graceDays?: number;
}

/** فرق الأيام بتوقيت القاهرة (end - now) */
export function cairoDaysBetween(now: Date, end: Date): number {
  const a = Date.parse(`${cairoDate(now)}T00:00:00Z`);
  const b = Date.parse(`${cairoDate(end)}T00:00:00Z`);
  return Math.round((b - a) / DAY_MS);
}

export function subscriptionState(sub: Subscription | undefined, now: Date): SubscriptionState {
  if (!sub?.endDate) return "expired";
  const end = sub.endDate.toDate();
  if (now <= end) return cairoDaysBetween(now, end) <= 7 ? "expiring" : "active";
  return now.getTime() <= end.getTime() + (sub.graceDays ?? 0) * DAY_MS ? "grace" : "expired";
}

/** حالة الفرع كلها للجدول: متوقف يدوي أو من الاشتراك يغلب */
export type BranchStatus = SubscriptionState | "stopped";
export function branchStatus(isActive: boolean, sub: Subscription | undefined, now: Date): BranchStatus {
  return isActive ? subscriptionState(sub, now) : "stopped";
}

export const STATUS_LABEL: Record<BranchStatus, string> = {
  active: "شغال",
  expiring: "الاشتراك قرّب يخلص",
  grace: "فترة سماح",
  expired: "منتهي",
  stopped: "متوقف",
};
export const STATUS_TONE: Record<BranchStatus, "success" | "warning" | "danger" | "neutral"> = {
  active: "success",
  expiring: "warning",
  grace: "warning",
  expired: "danger",
  stopped: "neutral",
};
