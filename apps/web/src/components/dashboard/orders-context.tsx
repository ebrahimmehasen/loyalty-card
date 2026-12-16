"use client";

import { createContext, use, useEffect, useRef, useState, type ReactNode } from "react";
import { collection, onSnapshot, orderBy, query, Timestamp, where } from "firebase/firestore";
import { firebaseClient } from "@/lib/firebase-client";
import { cairoDayStart, DAY_MS } from "@/lib/cairo";
import { playChime } from "@/lib/chime";
import type { OrderDoc } from "./data";
import { useLocalPref } from "./local-pref";

interface OrdersState {
  /** طلبات امبارح والنهارده للفرع المختار (الأحدث الأول) */
  orders: OrderDoc[];
  loading: boolean;
  error: string | null;
  /** طلبات وصلت وإحنا فاتحين اللوحة ولسه محدش شافها (بتلمع) */
  fresh: Set<string>;
  acknowledge: (id: string) => void;
  muted: boolean;
  setMuted: (m: boolean) => void;
}

const OrdersContext = createContext<OrdersState | null>(null);
export function useOrders() {
  const ctx = use(OrdersContext);
  if (!ctx) throw new Error("useOrders outside OrdersProvider");
  return ctx;
}

/**
 * بيسمع لطلبات الفرع طول ما اللوحة مفتوحة (أي صفحة)، عشان صوت الطلب الجديد
 * وعدّاد الـ Sidebar يشتغلوا من أي مكان.
 */
export function OrdersProvider({ brandId, branchId, children }: { brandId: string; branchId: string | null; children: ReactNode }) {
  const [state, setState] = useState<{ key: string | null; orders: OrderDoc[]; error: string | null }>({ key: null, orders: [], error: null });
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const [mutedPref, setMutedPref] = useLocalPref("dash.muted", "0");
  const muted = mutedPref === "1";
  const mutedRef = useRef(muted);
  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const key = branchId ? `${brandId}/${branchId}` : null;
  useEffect(() => {
    if (!branchId) return;
    const since = new Date(cairoDayStart().getTime() - DAY_MS);
    const q = query(
      collection(firebaseClient().db, "orders"),
      where("brandId", "==", brandId),
      where("branchId", "==", branchId),
      where("createdAt", ">=", Timestamp.fromDate(since)),
      orderBy("createdAt", "desc"),
    );
    let first = true;
    return onSnapshot(
      q,
      (snap) => {
        const orders = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as OrderDoc);
        // أول snapshot = الموجود قبل ما نفتح؛ بعد كده أي طلب جديد pending = تنبيه
        const arrived = first
          ? []
          : snap.docChanges().filter((c) => c.type === "added" && c.doc.get("status") === "pending").map((c) => c.doc.id);
        first = false;
        setState({ key: `${brandId}/${branchId}`, orders, error: null });
        if (arrived.length) {
          setFresh((f) => new Set([...f, ...arrived]));
          if (!mutedRef.current) playChime();
        }
      },
      (e) => setState({ key: `${brandId}/${branchId}`, orders: [], error: e.message }),
    );
  }, [brandId, branchId]);

  const current = state.key === key;
  const value: OrdersState = {
    orders: current ? state.orders : [],
    loading: key !== null && !current,
    error: current ? state.error : null,
    fresh,
    acknowledge: (id) =>
      setFresh((f) => {
        if (!f.has(id)) return f;
        const n = new Set(f);
        n.delete(id);
        return n;
      }),
    muted,
    setMuted: (m) => {
      setMutedPref(m ? "1" : "0");
      // أول ضغطة بتفتح الصوت في المتصفح (autoplay policy)
      if (!m) playChime();
    },
  };
  return <OrdersContext value={value}>{children}</OrdersContext>;
}
