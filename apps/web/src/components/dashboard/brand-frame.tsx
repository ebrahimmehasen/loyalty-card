"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, use, useState, type ReactNode } from "react";
import { BrandThemeProvider } from "@/components/theme/brand-theme-provider";
import { Spinner } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { cn } from "@/lib/cn";
import { canEditBrand, useAuth } from "./auth-provider";
import { BrandLogo } from "./brand-logo";
import { Topbar } from "./dashboard-shell";
import { useBrand, useBranches, type BranchDoc, type BrandDoc } from "./data";
import { Icon, type IconName } from "./icons";
import { useLocalPref } from "./local-pref";
import { OrdersProvider, useOrders } from "./orders-context";

const BrandContext = createContext<BrandDoc | null>(null);
export function useCurrentBrand() {
  const b = use(BrandContext);
  if (!b) throw new Error("useCurrentBrand outside BrandFrame");
  return b;
}

interface BranchState {
  /** الفروع اللي الموظف يشوفها (مدير الفرع: فرعه بس) */
  branches: BranchDoc[];
  branch: BranchDoc | null;
  setBranchId: (id: string) => void;
  isOwner: boolean;
}
const BranchContext = createContext<BranchState | null>(null);
export function useCurrentBranch() {
  const b = use(BranchContext);
  if (!b) throw new Error("useCurrentBranch outside BrandFrame");
  return b;
}

interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  ownerOnly?: boolean;
}
const NAV: { title?: string; items: NavItem[] }[] = [
  {
    items: [
      { href: "", label: "الرئيسية", icon: "home" },
      { href: "/orders", label: "الطلبات", icon: "orders" },
      { href: "/redeem", label: "صرف المكافأة", icon: "scan" },
      { href: "/customers", label: "العملاء", icon: "users" },
    ],
  },
  {
    title: "الفرع",
    items: [
      { href: "/menu", label: "المنيو", icon: "menu" },
      { href: "/campaigns", label: "التواصل مع العملاء", icon: "megaphone" },
      { href: "/branches", label: "نطاق القرب", icon: "pin" },
    ],
  },
  {
    title: "البراند",
    items: [
      { href: "/notifications", label: "إشعارات القرب", icon: "bell", ownerOnly: true },
      { href: "/settings", label: "الإعدادات", icon: "settings", ownerOnly: true },
    ],
  },
];

/** هيكل لوحة البراند: Sidebar يمين + Topbar فيه اختيار الفرع، وكل حاجة بثيم البراند */
export function BrandFrame({ params, children }: { params: Promise<{ brandId: string }>; children: ReactNode }) {
  const { brandId } = use(params);
  const { staff } = useAuth();
  const { data: brand, loading } = useBrand(brandId);
  const { data: allBranches, loading: branchesLoading } = useBranches(brandId);
  const [storedBranch, setBranchId] = useLocalPref(`dash.branch.${brandId}`, "");

  if (loading || branchesLoading) {
    return (
      <div className="grid min-h-dvh place-items-center text-muted">
        <Spinner className="size-6" />
      </div>
    );
  }
  const isOwner = canEditBrand(staff, brandId);
  const allowed = staff && (isOwner || staff.brandIds.includes(brandId));
  if (!brand || !allowed) {
    return (
      <div className="min-h-dvh">
        <Topbar />
        <p className="m-8 rounded-lg border border-dashed border-border p-8 text-center text-muted">البراند ده مش موجود أو مش تبعك.</p>
      </div>
    );
  }

  const branches = isOwner ? allBranches : allBranches.filter((b) => staff!.branchIds.includes(b.id));
  const branch = branches.find((b) => b.id === storedBranch) ?? branches[0] ?? null;

  return (
    <BrandThemeProvider theme={brand.theme}>
      <BrandContext value={brand}>
        <BranchContext value={{ branches, branch, setBranchId, isOwner }}>
          <OrdersProvider brandId={brandId} branchId={branch?.id ?? null}>
            <Layout brand={brand}>{children}</Layout>
          </OrdersProvider>
        </BranchContext>
      </BrandContext>
    </BrandThemeProvider>
  );
}

function Layout({ brand, children }: { brand: BrandDoc; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const base = `/dashboard/brands/${brand.id}`;
  const { isOwner } = useCurrentBranch();
  const { orders, muted, setMuted } = useOrders();
  const pending = orders.filter((o) => o.status === "pending").length;

  const isActive = (href: string) => (href === "" ? path === base : path === base + href || path.startsWith(base + href + "/"));

  const sidebar = (
    <nav aria-label="أقسام اللوحة" className="flex flex-col gap-5 p-4">
      <div className="flex items-center gap-3 px-2">
        <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-primary text-xl text-on-primary">
          <BrandLogo src={brand.logo} />
        </span>
        <div className="min-w-0">
          <div className="truncate font-bold">{brand.name}</div>
          <Link href="/dashboard" className="text-xs text-muted hover:text-text">
            كل البراندات
          </Link>
        </div>
      </div>
      {NAV.map((group, gi) => {
        const items = group.items.filter((i) => !i.ownerOnly || isOwner);
        if (!items.length) return null;
        return (
          <div key={gi} className="flex flex-col gap-1">
            {group.title && <div className="px-3 pb-1 text-xs font-semibold text-muted">{group.title}</div>}
            {items.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={base + item.href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-md px-3 py-2.5 font-medium transition",
                    active ? "bg-primary text-on-primary shadow-soft-sm" : "text-text/80 hover:bg-surface-muted hover:text-text",
                  )}
                >
                  <Icon name={item.icon} />
                  <span className="flex-1">{item.label}</span>
                  {item.href === "/orders" && pending > 0 && (
                    <span
                      className={cn(
                        "grid min-w-6 place-items-center rounded-full px-1.5 text-xs font-bold tabular-nums",
                        active ? "bg-on-primary text-primary" : "animate-pulse bg-accent text-on-accent",
                      )}
                    >
                      {pending}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        );
      })}
      {/* على الشاشات الأصغر من xl مفتاح الثيم بيبقى هنا بدل الـ Topbar */}
      <div className="px-2 pt-2 xl:hidden">
        <ThemeToggle />
      </div>
    </nav>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[260px_minmax(0,1fr)]">
      {/* Sidebar ثابت على الشاشات الكبيرة */}
      <aside className="sticky top-0 hidden h-dvh overflow-y-auto border-e border-border bg-surface lg:block">{sidebar}</aside>

      {/* Drawer على الموبايل */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="القائمة">
          <button className="absolute inset-0 bg-black/40" aria-label="اقفل القائمة" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 start-0 w-72 overflow-y-auto bg-surface shadow-soft-lg">{sidebar}</aside>
        </div>
      )}

      <div className="min-w-0">
        <Topbar
          start={
            <button
              className="grid size-10 place-items-center rounded-md hover:bg-surface-muted lg:hidden"
              aria-label="افتح القائمة"
              onClick={() => setOpen(true)}
            >
              <Icon name="burger" />
            </button>
          }
          middle={<BranchSwitcher />}
          end={
            <button
              onClick={() => setMuted(!muted)}
              className="grid size-10 place-items-center rounded-md text-muted hover:bg-surface-muted hover:text-text"
              aria-label={muted ? "شغّل صوت الطلبات" : "اكتم صوت الطلبات"}
              title={muted ? "صوت الطلبات مقفول" : "صوت الطلبات شغال"}
            >
              <Icon name={muted ? "mute" : "sound"} />
            </button>
          }
        />
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      </div>
    </div>
  );
}

function BranchSwitcher() {
  const { branches, branch, setBranchId } = useCurrentBranch();
  if (!branch) return <span className="text-sm text-muted">مفيش فروع</span>;
  if (branches.length === 1) {
    return (
      <div className="flex min-w-0 items-center gap-2 text-sm">
        <Icon name="pin" className="size-4 text-primary" />
        <span className="truncate whitespace-nowrap font-semibold">فرع {branch.name}</span>
      </div>
    );
  }
  return (
    <label className="flex w-fit items-center gap-2 rounded-md border border-border bg-surface px-3 py-1.5 text-sm">
      <Icon name="pin" className="size-4 text-primary" />
      <span className="sr-only">الفرع</span>
      <select
        value={branch.id}
        onChange={(e) => setBranchId(e.target.value)}
        className="max-w-48 bg-transparent font-semibold outline-none"
      >
        {branches.map((b) => (
          <option key={b.id} value={b.id}>
            فرع {b.name}
            {b.isActive ? "" : " (موقوف)"}
          </option>
        ))}
      </select>
    </label>
  );
}

/** عنوان الصفحة */
export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        {description && <p className="mt-1 text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Empty state متصمم */
export function EmptyState({ icon, title, body, action }: { icon: IconName; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-border bg-surface/50 px-6 py-12 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-primary/10 text-primary">
        <Icon name={icon} className="size-7" />
      </span>
      <h3 className="mt-4 font-bold">{title}</h3>
      {body && <p className="mt-1 max-w-sm text-sm text-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
