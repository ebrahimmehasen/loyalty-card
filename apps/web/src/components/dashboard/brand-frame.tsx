"use client";

import Link from "next/link";
import { createContext, use, useState, type ReactNode } from "react";
import { BrandThemeProvider } from "@/components/theme/brand-theme-provider";
import { Spinner } from "@/components/ui/button";
import { formatDate } from "@/lib/cairo";
import { cn } from "@/lib/cn";
import { cairoDaysBetween, subscriptionState } from "@/lib/subscription";
import { AppFrame, type FrameNavGroup } from "./app-frame";
import { canEditBrand, useAuth } from "./auth-provider";
import { BrandLogo } from "./brand-logo";
import { Topbar } from "./dashboard-shell";
import { useBrand, useBranches, useBranchPrivate, type BranchDoc, type BrandDoc } from "./data";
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
  const base = `/dashboard/brands/${brand.id}`;
  const { staff } = useAuth();
  const { isOwner, branch } = useCurrentBranch();
  const { orders, muted, setMuted } = useOrders();
  const pending = orders.filter((o) => o.status === "pending").length;

  const nav: FrameNavGroup[] = NAV.map((g) => ({
    title: g.title,
    items: g.items
      .filter((i) => !i.ownerOnly || isOwner)
      .map((i) => ({ href: base + i.href, label: i.label, icon: i.icon, exact: i.href === "", badge: i.href === "/orders" ? pending : undefined })),
  }));

  return (
    <AppFrame
      header={
        <div className="flex items-center gap-3 px-2">
          <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-primary text-xl text-on-primary">
            <BrandLogo src={brand.logo} />
          </span>
          <div className="min-w-0">
            <div className="truncate font-bold">{brand.name}</div>
            <Link href={staff?.role === "super_admin" ? "/admin" : "/dashboard"} className="text-xs text-muted hover:text-text">
              {staff?.role === "super_admin" ? "لوحة الأدمن" : "كل البراندات"}
            </Link>
          </div>
        </div>
      }
      nav={nav}
      banner={
        staff?.role === "super_admin" ? (
          <AdminBanner brand={brand.name} branch={branch?.name} />
        ) : isOwner && branch ? (
          <SubscriptionBanner branchId={branch.id} branchName={branch.name} />
        ) : null
      }
      topMiddle={<BranchSwitcher />}
      topEnd={
        <button
          onClick={() => setMuted(!muted)}
          className="grid size-10 place-items-center rounded-md text-muted hover:bg-surface-muted hover:text-text"
          aria-label={muted ? "شغّل صوت الطلبات" : "اكتم صوت الطلبات"}
          title={muted ? "صوت الطلبات مقفول" : "صوت الطلبات شغال"}
        >
          <Icon name={muted ? "mute" : "sound"} />
        </button>
      }
    >
      {children}
    </AppFrame>
  );
}

/** الأدمن داخل على لوحة فرع بصلاحيات صاحب البراند */
function AdminBanner({ brand, branch }: { brand: string; branch?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-warning px-4 py-2 text-center text-sm font-semibold text-[#2a1d00]">
      <span>
        🛡️ إنت داخل كأدمن على {branch ? `فرع ${branch} — ` : ""}
        {brand}. أي تعديل هنا بيتسجّل باسمك.
      </span>
      <Link href="/admin" className="rounded-md bg-black/10 px-2.5 py-0.5 hover:bg-black/20">
        ارجع للوحة الأدمن
      </Link>
    </div>
  );
}

/** تنبيه لصاحب البراند لو اشتراك الفرع قرّب يخلص أو خلص */
function SubscriptionBanner({ branchId, branchName }: { branchId: string; branchName: string }) {
  const { data: priv } = useBranchPrivate(branchId);
  const [now] = useState(() => new Date());
  const end = priv?.subscription?.endDate?.toDate();
  if (!end) return null;
  const state = subscriptionState(priv!.subscription, now);
  if (state === "active") return null;
  const days = cairoDaysBetween(now, end);
  const text =
    state === "expiring"
      ? days <= 0
        ? `اشتراك فرع ${branchName} بيخلص النهارده.`
        : `اشتراك فرع ${branchName} بيخلص ${days === 1 ? "بكرة" : `بعد ${days} أيام`} (${formatDate(end)}).`
      : state === "grace"
        ? `اشتراك فرع ${branchName} خلص يوم ${formatDate(end)}، والفرع شغال في فترة السماح.`
        : `اشتراك فرع ${branchName} خلص، والعملاء مش هيقدروا يعلّموا الكارت أو يطلبوا.`;
  return (
    <div
      role="status"
      className={cn(
        "px-4 py-2 text-center text-sm font-semibold",
        state === "expiring" ? "bg-warning/90 text-[#2a1d00]" : "bg-danger text-white",
      )}
    >
      {text} كلّمنا عشان تجدّد.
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
