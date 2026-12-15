"use client";

import { useEffect, useState } from "react";
import { collection, doc, documentId, onSnapshot, query, where, type GeoPoint } from "firebase/firestore";
import { firebaseClient } from "@/lib/firebase-client";
import type { BrandTheme } from "@/lib/brand-theme";
import type { NotificationTemplates } from "@/lib/notification-templates";

export interface BrandDoc {
  id: string;
  name: string;
  logo?: string;
  theme: BrandTheme;
  reward: { stampsRequired: number; rewardTitle: string };
  notificationTemplates?: NotificationTemplates;
}

export interface BranchDoc {
  id: string;
  brandId: string;
  name: string;
  address: string;
  location: GeoPoint;
  radiusMeters: number;
  isActive: boolean;
}

type Live<T> = { data: T; loading: boolean; error: string | null };

function useLive<T>(subscribe: ((set: (v: T) => void, fail: (e: Error) => void) => () => void) | null, initial: T, deps: unknown[]): Live<T> {
  const [state, setState] = useState<Live<T>>({ data: initial, loading: true, error: null });
  useEffect(() => {
    if (!subscribe) return;
    return subscribe(
      (data) => setState({ data, loading: false, error: null }),
      (e) => setState((s) => ({ ...s, loading: false, error: e.message })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}

const toBrand = (id: string, d: Record<string, unknown>): BrandDoc => ({ id, ...(d as Omit<BrandDoc, "id">) });

export function useBrand(brandId: string) {
  return useLive<BrandDoc | null>(
    (set, fail) => onSnapshot(doc(firebaseClient().db, "brands", brandId), (s) => set(s.exists() ? toBrand(s.id, s.data()) : null), fail),
    null,
    [brandId],
  );
}

/** super_admin: كل البراندات. غير كده: البراندات اللي في الـ claims بس (القواعد بتسمح بالقراية لأي حد عامل Login) */
export function useBrands(ids: string[] | "all") {
  const key = ids === "all" ? "all" : ids.join(",");
  return useLive<BrandDoc[]>(
    (set, fail) => {
      const col = collection(firebaseClient().db, "brands");
      if (ids !== "all" && ids.length === 0) {
        set([]);
        return () => {};
      }
      const q = ids === "all" ? col : query(col, where(documentId(), "in", ids.slice(0, 30)));
      return onSnapshot(q, (s) => set(s.docs.map((d) => toBrand(d.id, d.data())).sort((a, b) => a.name.localeCompare(b.name, "ar"))), fail);
    },
    [],
    [key],
  );
}

export function useBranches(brandId: string) {
  return useLive<BranchDoc[]>(
    (set, fail) =>
      onSnapshot(
        query(collection(firebaseClient().db, "branches"), where("brandId", "==", brandId)),
        (s) => set(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BranchDoc, "id">) })).sort((a, b) => a.name.localeCompare(b.name, "ar"))),
        fail,
      ),
    [],
    [brandId],
  );
}
