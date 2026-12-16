"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { AppFrame, type FrameNavGroup } from "@/components/dashboard/app-frame";
import { useAuth } from "@/components/dashboard/auth-provider";
import { useOpenAlerts } from "./admin-data";

/** لوحة الأدمن: super_admin بس */
export function AdminFrame({ children }: { children: ReactNode }) {
  const { staff, signOut } = useAuth();
  const alerts = useOpenAlerts();
  if (staff?.role !== "super_admin") {
    return (
      <div className="grid min-h-dvh place-items-center px-4">
        <div className="w-full max-w-sm rounded-xl border border-border bg-surface p-8 text-center shadow-soft-md">
          <h1 className="text-xl font-bold">لوحة الأدمن لمدير السيستم بس</h1>
          <p className="mt-2 text-muted">لو إنت صاحب براند أو مدير فرع، لوحتك من هنا.</p>
          <div className="mt-6 flex justify-center gap-2">
            <Link href="/dashboard" className="rounded-md bg-primary px-4 py-2 font-semibold text-on-primary">
              لوحة البراند
            </Link>
            <Button variant="ghost" onClick={signOut}>
              خروج
            </Button>
          </div>
        </div>
      </div>
    );
  }
  const nav: FrameNavGroup[] = [
    {
      items: [
        { href: "/admin", label: "البراندات والفروع", icon: "home", exact: true },
        { href: "/admin/subscriptions", label: "الاشتراكات", icon: "calendar", badge: alerts.data.length },
        { href: "/admin/customers", label: "كل العملاء", icon: "users" },
        { href: "/admin/campaigns", label: "الإعلانات", icon: "megaphone" },
      ],
    },
  ];
  return (
    <AppFrame
      header={
        <div className="flex items-center gap-3 px-2">
          <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-text text-xl text-surface">🛡️</span>
          <div className="min-w-0">
            <div className="truncate font-bold">لوحة الأدمن</div>
            <div className="text-xs text-muted">Loyalty Card</div>
          </div>
        </div>
      }
      nav={nav}
    >
      {children}
    </AppFrame>
  );
}
