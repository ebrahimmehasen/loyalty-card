"use client";

import { createContext, use, useEffect, useState, type ReactNode } from "react";
import { onIdTokenChanged, signInWithEmailAndPassword, signOut as fbSignOut, type User } from "firebase/auth";
import { firebaseClient } from "@/lib/firebase-client";

export type StaffRole = "super_admin" | "brand_owner" | "branch_manager";

export interface Staff {
  user: User;
  role: StaffRole | "customer" | null;
  brandIds: string[];
  branchIds: string[];
}

interface AuthState {
  staff: Staff | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [staff, setStaff] = useState<Staff | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { auth } = firebaseClient();
    // الصلاحيات من الـ Custom Claims (role, brandIds, branchIds)
    return onIdTokenChanged(auth, async (user) => {
      if (!user) {
        setStaff(null);
        setLoading(false);
        return;
      }
      const { claims } = await user.getIdTokenResult();
      setStaff({
        user,
        role: (claims.role as Staff["role"]) ?? null,
        brandIds: (claims.brandIds as string[] | undefined) ?? [],
        branchIds: (claims.branchIds as string[] | undefined) ?? [],
      });
      setLoading(false);
    });
  }, []);

  const value: AuthState = {
    staff,
    loading,
    signIn: async (email, password) => {
      await signInWithEmailAndPassword(firebaseClient().auth, email, password);
    },
    signOut: () => fbSignOut(firebaseClient().auth),
  };
  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth() {
  const ctx = use(AuthContext);
  if (!ctx) throw new Error("useAuth outside AuthProvider");
  return ctx;
}

export const canEditBrand = (s: Staff | null, brandId: string) =>
  !!s && (s.role === "super_admin" || (s.role === "brand_owner" && s.brandIds.includes(brandId)));
