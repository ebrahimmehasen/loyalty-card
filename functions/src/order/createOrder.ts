import { getFirestore, Timestamp, type Firestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { logger } from "firebase-functions/v2";

import { isOpenAt } from "../lib/time.js";
import { isSubscriptionActive } from "../stamp/stampCard.js";
import type { Branch, BranchPrivate, Brand, MenuCategory, MenuItem, Order, UserProfile } from "../models.js";

export const MAX_LINES = 30;
export const MAX_QTY = 20;
export const MAX_NOTE = 140;
export const MAX_NOTES = 300;
/** أقصى عدد طلبات مفتوحة للعميل في نفس الوقت (ضد الإزعاج) */
export const MAX_OPEN_ORDERS = 3;

export type OrderErrorCode =
  | "UNAUTHENTICATED"
  | "PROFILE_REQUIRED"
  | "INVALID_INPUT"
  | "BRANCH_INACTIVE"
  | "BRANCH_CLOSED"
  | "ITEM_UNAVAILABLE"
  | "TOO_MANY_OPEN_ORDERS";

export class OrderError extends Error {
  constructor(public readonly code: OrderErrorCode, public readonly details?: Record<string, unknown>) {
    super(code);
  }
}

export interface OrderLineInput {
  itemId: string;
  qty: number;
  note?: string;
}
export interface CreateOrderInput {
  branchId: string;
  items: OrderLineInput[];
  notes?: string;
}
export interface CreateOrderResult {
  orderId: string;
  total: number;
}

const ID_RE = /^[A-Za-z0-9_-]{1,128}$/;
const cleanText = (v: unknown, max: number) =>
  typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max) : "";

export function parseOrderInput(data: unknown): CreateOrderInput {
  const d = (data ?? {}) as Record<string, unknown>;
  const branchId = typeof d.branchId === "string" ? d.branchId : "";
  if (!ID_RE.test(branchId)) throw new OrderError("INVALID_INPUT");
  if (!Array.isArray(d.items) || d.items.length === 0 || d.items.length > MAX_LINES) throw new OrderError("INVALID_INPUT");

  const items: OrderLineInput[] = d.items.map((raw) => {
    const l = (raw ?? {}) as Record<string, unknown>;
    const itemId = typeof l.itemId === "string" ? l.itemId : "";
    const qty = l.qty;
    if (!ID_RE.test(itemId) || typeof qty !== "number" || !Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) {
      throw new OrderError("INVALID_INPUT");
    }
    const note = cleanText(l.note, MAX_NOTE);
    return note ? { itemId, qty, note } : { itemId, qty };
  });
  const notes = cleanText(d.notes, MAX_NOTES);
  return notes ? { branchId, items, notes } : { branchId, items };
}

/** الفلوس بالقرش عشان مفيش أخطاء كسور (12.5 × 3) */
const toPiasters = (egp: number) => Math.round(egp * 100);

export async function createOrderLogic(db: Firestore, uid: string, data: unknown, now = new Date()): Promise<CreateOrderResult> {
  const input = parseOrderInput(data);

  const [branchSnap, privSnap, userSnap] = await Promise.all([
    db.doc(`branches/${input.branchId}`).get(),
    db.doc(`branchPrivate/${input.branchId}`).get(),
    db.doc(`users/${uid}`).get(),
  ]);
  if (!userSnap.exists) throw new OrderError("PROFILE_REQUIRED");
  if (!branchSnap.exists) throw new OrderError("BRANCH_INACTIVE");
  const branch = branchSnap.data() as Branch;
  const priv = privSnap.data() as BranchPrivate | undefined;
  if (!branch.isActive || !isSubscriptionActive(priv?.subscription, now)) throw new OrderError("BRANCH_INACTIVE");
  if (!isOpenAt(branch.openingHours, now)) throw new OrderError("BRANCH_CLOSED");

  const open = await db
    .collection("orders")
    .where("uid", "==", uid)
    .where("status", "in", ["pending", "accepted", "ready"])
    .limit(MAX_OPEN_ORDERS)
    .get();
  if (open.size >= MAX_OPEN_ORDERS) throw new OrderError("TOO_MANY_OPEN_ORDERS");

  // الأسعار والأسماء من المنيو على السيرفر، مش من التطبيق
  const uniqueIds = [...new Set(input.items.map((l) => l.itemId))];
  const itemSnaps = await db.getAll(...uniqueIds.map((id) => db.doc(`menus/${input.branchId}/items/${id}`)));
  const items = new Map<string, MenuItem>();
  for (const s of itemSnaps) if (s.exists) items.set(s.id, s.data() as MenuItem);

  const categoryIds = [...new Set([...items.values()].map((i) => i.categoryId))];
  const catSnaps = categoryIds.length
    ? await db.getAll(...categoryIds.map((id) => db.doc(`menus/${input.branchId}/categories/${id}`)))
    : [];
  const availableCats = new Set(catSnaps.filter((s) => s.exists && (s.data() as MenuCategory).isAvailable).map((s) => s.id));

  const unavailable = uniqueIds.filter((id) => {
    const it = items.get(id);
    return !it || !it.isAvailable || !availableCats.has(it.categoryId) || !(it.price >= 0);
  });
  if (unavailable.length) {
    throw new OrderError("ITEM_UNAVAILABLE", {
      itemIds: unavailable,
      names: unavailable.map((id) => items.get(id)?.name).filter(Boolean),
    });
  }

  const lines = input.items.map((l) => {
    const it = items.get(l.itemId)!;
    return { itemId: l.itemId, name: it.name, price: it.price, qty: l.qty, ...(l.note ? { note: l.note } : {}) };
  });
  const total = lines.reduce((sum, l) => sum + toPiasters(l.price) * l.qty, 0) / 100;

  const brandSnap = await db.doc(`brands/${branch.brandId}`).get();
  const brand = brandSnap.data() as Brand | undefined;
  const user = userSnap.data() as UserProfile;
  const nowTs = Timestamp.fromDate(now);

  const order: Order = {
    brandId: branch.brandId,
    brandName: brand?.name ?? "",
    branchId: input.branchId,
    branchName: branch.name,
    uid,
    customerName: user.name,
    ...(user.phone ? { customerPhone: user.phone } : {}),
    ...(user.photoUrl ? { customerPhotoUrl: user.photoUrl } : {}),
    items: lines,
    total,
    status: "pending",
    ...(input.notes ? { notes: input.notes } : {}),
    pointsAwarded: false,
    statusHistory: [{ status: "pending", at: nowTs, by: uid }],
    createdAt: nowTs,
    updatedAt: nowTs,
  };
  const ref = db.collection("orders").doc();
  await ref.create(order);
  return { orderId: ref.id, total };
}

const httpsCode: Record<OrderErrorCode, ConstructorParameters<typeof HttpsError>[0]> = {
  UNAUTHENTICATED: "unauthenticated",
  PROFILE_REQUIRED: "failed-precondition",
  INVALID_INPUT: "invalid-argument",
  BRANCH_INACTIVE: "failed-precondition",
  BRANCH_CLOSED: "failed-precondition",
  ITEM_UNAVAILABLE: "failed-precondition",
  TOO_MANY_OPEN_ORDERS: "resource-exhausted",
};

export const createOrder = onCall(async (request): Promise<CreateOrderResult> => {
  try {
    if (!request.auth) throw new OrderError("UNAUTHENTICATED");
    return await createOrderLogic(getFirestore(), request.auth.uid, request.data);
  } catch (e) {
    if (e instanceof OrderError) throw new HttpsError(httpsCode[e.code], e.code, { code: e.code, ...e.details });
    logger.error("createOrder failed", e);
    throw new HttpsError("internal", "INTERNAL", { code: "INTERNAL" });
  }
});
