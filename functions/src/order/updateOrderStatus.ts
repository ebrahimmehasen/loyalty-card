import { FieldValue, getFirestore, type Firestore } from "firebase-admin/firestore";
import { logger } from "firebase-functions/v2";
import { HttpsError, onCall } from "firebase-functions/v2/https";

import { fcmSender, type PushSender } from "../lib/push.js";
import type { AuthClaims, Order, OrderStatus } from "../models.js";
import { handleOrderUpdate } from "./onOrderUpdated.js";

/**
 * الموظف بيغيّر حالة الطلب من اللوحة، والعميل بيلغي طلبه من التطبيق (بدل ما يكتبوا في Firestore
 * والـ trigger يتصرّف).
 * نفس الانتقالات اللي في firestore.rules، وبعدها handleOrderUpdate: السجل، والنقطتين، والإشعار.
 * كده المنطق شغال من غير Firestore triggers (يعني من غير Cloud Functions/Blaze).
 */
export type UpdateOrderErrorCode = "UNAUTHENTICATED" | "INVALID_ARGUMENT" | "NOT_FOUND" | "PERMISSION_DENIED" | "INVALID_TRANSITION";

export class UpdateOrderError extends Error {
  constructor(public code: UpdateOrderErrorCode) {
    super(code);
  }
}

const NEXT: Partial<Record<OrderStatus, OrderStatus[]>> = {
  pending: ["accepted", "cancelled"],
  accepted: ["ready", "cancelled"],
  ready: ["completed", "cancelled"],
};
const STATUSES: OrderStatus[] = ["pending", "accepted", "ready", "completed", "cancelled"];

export function isStaffForOrder(claims: AuthClaims, order: Pick<Order, "brandId" | "branchId">): boolean {
  if (claims.role === "super_admin") return true;
  if (claims.role === "brand_owner") return (claims.brandIds ?? []).includes(order.brandId);
  if (claims.role === "branch_manager") return (claims.branchIds ?? []).includes(order.branchId);
  return false;
}

export async function updateOrderStatusLogic(
  db: Firestore,
  uid: string,
  claims: AuthClaims,
  data: unknown,
  send: PushSender,
  now = new Date(),
): Promise<{ status: OrderStatus; pointsAwarded: boolean }> {
  const { orderId, status } = (data ?? {}) as { orderId?: unknown; status?: unknown };
  if (typeof orderId !== "string" || !orderId || orderId.includes("/") || orderId.length > 128) throw new UpdateOrderError("INVALID_ARGUMENT");
  if (typeof status !== "string" || !STATUSES.includes(status as OrderStatus)) throw new UpdateOrderError("INVALID_ARGUMENT");
  const to = status as OrderStatus;

  const ref = db.doc(`orders/${orderId}`);
  // التحقق والكتابة في transaction: لو موظفين داسوا في نفس اللحظة، واحد بس اللي بيعدّي
  const before = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new UpdateOrderError("NOT_FOUND");
    const order = snap.data() as Order;
    if (isStaffForOrder(claims, order)) {
      if (!(NEXT[order.status] ?? []).includes(to)) throw new UpdateOrderError("INVALID_TRANSITION");
    } else if (order.uid === uid) {
      // العميل يلغي طلبه طول ما الفرع لسه ما قبلوش
      if (order.status !== "pending" || to !== "cancelled") throw new UpdateOrderError("INVALID_TRANSITION");
    } else {
      throw new UpdateOrderError("PERMISSION_DENIED");
    }
    tx.update(ref, { status: to, updatedAt: FieldValue.serverTimestamp() });
    return order;
  });

  const { pointsAwarded } = await handleOrderUpdate(db, orderId, before, { ...before, status: to }, uid, send, now);
  return { status: to, pointsAwarded };
}

const HTTPS: Record<UpdateOrderErrorCode, "unauthenticated" | "invalid-argument" | "not-found" | "permission-denied" | "failed-precondition"> = {
  UNAUTHENTICATED: "unauthenticated",
  INVALID_ARGUMENT: "invalid-argument",
  NOT_FOUND: "not-found",
  PERMISSION_DENIED: "permission-denied",
  INVALID_TRANSITION: "failed-precondition",
};

export const updateOrderStatus = onCall(async (req) => {
  try {
    if (!req.auth) throw new UpdateOrderError("UNAUTHENTICATED");
    return await updateOrderStatusLogic(getFirestore(), req.auth.uid, req.auth.token as AuthClaims, req.data, fcmSender);
  } catch (e) {
    if (e instanceof UpdateOrderError) throw new HttpsError(HTTPS[e.code], e.code, { code: e.code });
    logger.error("updateOrderStatus failed", e);
    throw new HttpsError("internal", "INTERNAL", { code: "INTERNAL" });
  }
});
