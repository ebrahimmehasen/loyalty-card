"use client";

import { useEffect, useState } from "react";
import {
  collection,
  doc,
  documentId,
  limit,
  onSnapshot,
  orderBy,
  query,
  Timestamp,
  where,
  type DocumentData,
  type GeoPoint,
  type Query,
} from "firebase/firestore";
import { firebaseClient } from "@/lib/firebase-client";
import type { BrandTheme } from "@/lib/brand-theme";
import type { NotificationTemplates } from "@/lib/notification-templates";
import type { Subscription } from "@/lib/subscription";

// ---------------------------------------------------------------------------
// الأنواع (نفس functions/src/models.ts)
// ---------------------------------------------------------------------------

export interface BrandDoc {
  id: string;
  name: string;
  logo?: string;
  theme: BrandTheme;
  reward: { stampsRequired: number; rewardTitle: string };
  notificationTemplates?: NotificationTemplates;
  ownerId?: string;
}

export interface BranchDoc {
  id: string;
  brandId: string;
  name: string;
  address: string;
  location: GeoPoint;
  radiusMeters: number;
  isActive: boolean;
  /** اتوقف أوتوماتيك عشان الاشتراك خلص */
  suspendedForSubscription?: boolean;
}

export type OrderStatus = "pending" | "accepted" | "ready" | "completed" | "cancelled";

export interface OrderDoc {
  id: string;
  brandId: string;
  branchId: string;
  uid: string;
  customerName: string;
  customerPhone?: string;
  customerPhotoUrl?: string;
  items: { itemId: string; name: string; price: number; qty: number; note?: string }[];
  total: number;
  status: OrderStatus;
  notes?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CardDoc {
  id: string;
  brandId: string;
  uid: string;
  customerName: string;
  customerPhone?: string;
  customerPhotoUrl?: string;
  stamps: number;
  totalStampsEver: number;
  rewardsRedeemed: number;
  lastStampAt?: Timestamp;
  joinedAt: Timestamp;
  joinedBranchId: string;
}

export type StampEventType = "scan" | "order" | "manual" | "redeem";

export interface StampEventDoc {
  id: string;
  brandId: string;
  uid: string;
  branchId: string;
  branchName?: string;
  type: StampEventType;
  points: number;
  createdAt: Timestamp;
}

export type SegmentType = "all" | "inactive" | "nearReward";

export interface CampaignDoc {
  id: string;
  brandId: string;
  title: string;
  body: string;
  segment: { type: SegmentType; days?: number };
  status?: "sent" | "failed";
  error?: string;
  stats?: { sent: number; opened: number; targeted?: number };
  createdBy: string;
  createdAt?: Timestamp;
  sentAt?: Timestamp;
}

export interface MenuCategoryDoc {
  id: string;
  name: string;
  order: number;
  isAvailable: boolean;
}

export interface MenuItemDoc {
  id: string;
  categoryId: string;
  name: string;
  description?: string;
  price: number;
  imageUrl?: string;
  isAvailable: boolean;
  order: number;
}

export interface BranchPrivateDoc {
  brandId: string;
  qrToken: string;
  subscription?: Subscription;
}

// ---------------------------------------------------------------------------
// Realtime hooks
// ---------------------------------------------------------------------------

export type Live<T> = { data: T; loading: boolean; error: string | null };

/** بيرجع loading لحد أول snapshot لنفس المفتاح (من غير setState جوه الـ effect) */
export function useLive<T>(key: string | null, subscribe: (set: (v: T) => void, fail: (e: Error) => void) => () => void, initial: T): Live<T> {
  const [state, setState] = useState<{ key: string | null; data: T; error: string | null }>({ key: null, data: initial, error: null });
  useEffect(() => {
    if (key === null) return;
    return subscribe(
      (data) => setState({ key, data, error: null }),
      (e) => setState({ key, data: initial, error: e.message }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const fresh = state.key === key;
  return { data: fresh ? state.data : initial, loading: key !== null && !fresh, error: fresh ? state.error : null };
}

export const db = () => firebaseClient().db;

export function liveQuery<T>(q: Query<DocumentData>, map: (id: string, d: DocumentData) => T) {
  return (set: (v: T[]) => void, fail: (e: Error) => void) =>
    onSnapshot(q, (s) => set(s.docs.map((d) => map(d.id, d.data()))), fail);
}
export const as = <T,>(id: string, d: DocumentData) => ({ id, ...d }) as T;

const EMPTY: never[] = [];

export function useBrand(brandId: string) {
  return useLive<BrandDoc | null>(
    brandId,
    (set, fail) => onSnapshot(doc(db(), "brands", brandId), (s) => set(s.exists() ? as<BrandDoc>(s.id, s.data()) : null), fail),
    null,
  );
}

/** super_admin: كل البراندات. غير كده: البراندات اللي في الـ claims بس */
export function useBrands(ids: string[] | "all") {
  const key = ids === "all" ? "all" : ids.join(",");
  return useLive<BrandDoc[]>(
    key,
    (set, fail) => {
      if (ids !== "all" && ids.length === 0) {
        set([]);
        return () => {};
      }
      const col = collection(db(), "brands");
      const q = ids === "all" ? query(col) : query(col, where(documentId(), "in", ids.slice(0, 30)));
      return liveQuery(q, as<BrandDoc>)((list) => set(list.sort((a, b) => a.name.localeCompare(b.name, "ar"))), fail);
    },
    EMPTY,
  );
}

export function useBranches(brandId: string) {
  return useLive<BranchDoc[]>(
    brandId,
    (set, fail) =>
      liveQuery(query(collection(db(), "branches"), where("brandId", "==", brandId)), as<BranchDoc>)(
        (list) => set(list.sort((a, b) => a.name.localeCompare(b.name, "ar"))),
        fail,
      ),
    EMPTY,
  );
}

export function useBranchPrivate(branchId: string | null) {
  return useLive<BranchPrivateDoc | null>(
    branchId,
    (set, fail) => onSnapshot(doc(db(), "branchPrivate", branchId!), (s) => set((s.data() as BranchPrivateDoc) ?? null), fail),
    null,
  );
}

/** طلبات الفرع من وقت معيّن (الأحدث الأول). brandId في الاستعلام عشان قواعد صاحب البراند */
export function useBranchOrders(brandId: string, branchId: string | null, since: Date) {
  const key = branchId ? `${brandId}/${branchId}/${since.getTime()}` : null;
  return useLive<OrderDoc[]>(
    key,
    liveQuery(
      query(
        collection(db(), "orders"),
        where("brandId", "==", brandId),
        where("branchId", "==", branchId ?? "-"),
        where("createdAt", ">=", Timestamp.fromDate(since)),
        orderBy("createdAt", "desc"),
      ),
      as<OrderDoc>,
    ),
    EMPTY,
  );
}

/** أختام وصرف الفرع من وقت معيّن */
export function useBranchEvents(brandId: string, branchId: string | null, since: Date) {
  const key = branchId ? `${brandId}/${branchId}/${since.getTime()}` : null;
  return useLive<StampEventDoc[]>(
    key,
    liveQuery(
      query(
        collection(db(), "stampEvents"),
        where("brandId", "==", brandId),
        where("branchId", "==", branchId ?? "-"),
        where("createdAt", ">=", Timestamp.fromDate(since)),
        orderBy("createdAt", "desc"),
      ),
      as<StampEventDoc>,
    ),
    EMPTY,
  );
}

/** عملاء جداد في الفرع من وقت معيّن (أول فرع = الفرع ده) */
export function useNewCustomers(brandId: string, branchId: string | null, since: Date) {
  const key = branchId ? `${brandId}/${branchId}/${since.getTime()}` : null;
  return useLive<CardDoc[]>(
    key,
    liveQuery(
      query(
        collection(db(), "cards"),
        where("brandId", "==", brandId),
        where("joinedBranchId", "==", branchId ?? "-"),
        where("joinedAt", ">=", Timestamp.fromDate(since)),
      ),
      as<CardDoc>,
    ),
    EMPTY,
  );
}

/** كل عملاء البراند (الأحدث تسجيلاً الأول) */
export const CUSTOMERS_LIMIT = 2000;
export function useBrandCards(brandId: string | null) {
  return useLive<CardDoc[]>(
    brandId,
    liveQuery(
      query(collection(db(), "cards"), where("brandId", "==", brandId ?? ""), orderBy("joinedAt", "desc"), limit(CUSTOMERS_LIMIT)),
      as<CardDoc>,
    ),
    EMPTY,
  );
}

export function useCard(cardId: string) {
  return useLive<CardDoc | null>(
    cardId,
    (set, fail) => onSnapshot(doc(db(), "cards", cardId), (s) => set(s.exists() ? as<CardDoc>(s.id, s.data()) : null), fail),
    null,
  );
}

/** سجل زيارات عميل في البراند */
export function useCustomerEvents(brandId: string, uid: string) {
  return useLive<StampEventDoc[]>(
    `${brandId}/${uid}`,
    liveQuery(
      query(
        collection(db(), "stampEvents"),
        where("uid", "==", uid),
        where("brandId", "==", brandId),
        orderBy("createdAt", "desc"),
        limit(200),
      ),
      as<StampEventDoc>,
    ),
    EMPTY,
  );
}

export function useCampaigns(brandId: string) {
  return useLive<CampaignDoc[]>(
    brandId,
    liveQuery(
      query(
        collection(db(), "campaigns"),
        where("scope", "==", "brand"),
        where("brandId", "==", brandId),
        orderBy("createdAt", "desc"),
        limit(20),
      ),
      as<CampaignDoc>,
    ),
    EMPTY,
  );
}

const byOrder = <T extends { order: number; name: string }>(a: T, b: T) => a.order - b.order || a.name.localeCompare(b.name, "ar");

export function useMenu(branchId: string | null) {
  const cats = useLive<MenuCategoryDoc[]>(
    branchId,
    liveQuery(collection(db(), "menus", branchId ?? "-", "categories"), as<MenuCategoryDoc>),
    EMPTY,
  );
  const items = useLive<MenuItemDoc[]>(
    branchId,
    liveQuery(collection(db(), "menus", branchId ?? "-", "items"), as<MenuItemDoc>),
    EMPTY,
  );
  return {
    categories: [...cats.data].sort(byOrder),
    items: [...items.data].sort(byOrder),
    loading: cats.loading || items.loading,
    error: cats.error ?? items.error,
  };
}
