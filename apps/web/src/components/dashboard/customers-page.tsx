"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { cairoDayStart, DAY_MS, relativeTime } from "@/lib/cairo";
import { cn } from "@/lib/cn";
import { EmptyState, PageHeader, useCurrentBranch, useCurrentBrand } from "./brand-frame";
import { CustomerAvatar, formatPhone } from "./customer-avatar";
import { CUSTOMERS_LIMIT, useBrandCards, type CardDoc } from "./data";
import { Icon } from "./icons";

type Filter = "all" | "today" | "nearReward" | "away";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "الكل" },
  { id: "today", label: "سجّلوا النهارده" },
  { id: "nearReward", label: "قريبين من المكافأة" },
  { id: "away", label: "غايبين +14 يوم" },
];
const PAGE = 20;

/** أرقام عربي/هندي ← إنجليزي عشان البحث بالموبايل */
export const normalizeDigits = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

export function CustomersPage() {
  const brand = useCurrentBrand();
  const { branches } = useCurrentBranch();
  const params = useSearchParams();
  const { data: cards, loading, error } = useBrandCards(brand.id);
  const [filter, setFilter] = useState<Filter>((params.get("filter") as Filter) ?? "all");
  const [branchFilter, setBranchFilter] = useState("all");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  // وقت فتح الصفحة (للفلتر "غايبين") — ثابت عشان الجدول مايتحرّكش وإنت بتقرا
  const [now] = useState(() => Date.now());

  const required = brand.reward.stampsRequired;
  const todayStart = cairoDayStart().getTime();
  const branchName = (id: string) => branches.find((b) => b.id === id)?.name ?? "فرع تاني";
  const lastVisit = (c: CardDoc) => (c.lastStampAt ?? c.joinedAt).toMillis();

  const needle = normalizeDigits(q.trim()).replace(/\s+/g, "");
  const filtered = cards.filter((c) => {
    if (filter === "today" && c.joinedAt.toMillis() < todayStart) return false;
    if (filter === "nearReward" && !(required - c.stamps >= 1 && required - c.stamps <= 3)) return false;
    if (filter === "away" && now - lastVisit(c) < 14 * DAY_MS) return false;
    if (branchFilter !== "all" && c.joinedBranchId !== branchFilter) return false;
    if (needle) {
      const phone = (c.customerPhone ?? "").replace("+20", "0");
      if (!c.customerName.replace(/\s+/g, "").includes(needle) && !phone.includes(needle)) return false;
    }
    return true;
  });
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const current = Math.min(page, pages - 1);
  const rows = filtered.slice(current * PAGE, current * PAGE + PAGE);
  const counts: Record<Filter, number> = {
    all: cards.length,
    today: cards.filter((c) => c.joinedAt.toMillis() >= todayStart).length,
    nearReward: cards.filter((c) => required - c.stamps >= 1 && required - c.stamps <= 3).length,
    away: cards.filter((c) => now - lastVisit(c) >= 14 * DAY_MS).length,
  };

  return (
    <>
      <PageHeader title="العملاء" description={`كل اللي عندهم كارت في ${brand.name}، من كل الفروع.`} />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <label className="flex h-11 flex-1 items-center gap-2 rounded-md border border-border bg-surface px-3 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
          <Icon name="search" className="size-4 text-muted" />
          <span className="sr-only">بحث</span>
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(0);
            }}
            placeholder="دوّر بالاسم أو رقم الموبايل"
            className="h-full w-full bg-transparent outline-none placeholder:text-muted/70"
          />
        </label>
        {branches.length > 1 && (
          <select
            value={branchFilter}
            onChange={(e) => {
              setBranchFilter(e.target.value);
              setPage(0);
            }}
            aria-label="أول فرع"
            className="h-11 rounded-md border border-border bg-surface px-3 outline-none focus:border-primary"
          >
            <option value="all">كل الفروع</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                سجّلوا في {b.name}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="فلتر">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            aria-pressed={filter === f.id}
            onClick={() => {
              setFilter(f.id);
              setPage(0);
            }}
            className={cn(
              "flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition",
              filter === f.id ? "border-primary bg-primary text-on-primary" : "border-border bg-surface hover:border-primary/50",
            )}
          >
            {f.label}
            <span className={cn("rounded-full px-1.5 text-xs tabular-nums", filter === f.id ? "bg-on-primary/20" : "bg-surface-muted")}>
              {loading ? "…" : counts[f.id]}
            </span>
          </button>
        ))}
      </div>

      {error ? (
        <p className="rounded-md bg-danger/10 p-3 text-sm text-danger">مقدرناش نجيب العملاء. اتأكد من النت.</p>
      ) : !loading && rows.length === 0 ? (
        cards.length === 0 ? (
          <EmptyState icon="users" title="مفيش عملاء لسه" body="اطبع QR الفرع من الإعدادات وحطه على الكاشير. أول ما حد يعمل Scan هيظهر هنا." />
        ) : (
          <EmptyState icon="search" title="مفيش نتايج" body="جرّب كلمة تانية أو غيّر الفلتر." />
        )
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-soft-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-surface-muted/60 text-muted">
                <tr>
                  <th className="px-4 py-3 text-start font-medium">العميل</th>
                  <th className="px-4 py-3 text-start font-medium">الموبايل</th>
                  <th className="px-4 py-3 text-start font-medium">الأختام</th>
                  <th className="px-4 py-3 text-start font-medium">آخر زيارة</th>
                  <th className="px-4 py-3 text-start font-medium">أول فرع</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loading
                  ? Array.from({ length: 6 }, (_, i) => (
                      <tr key={i}>
                        <td colSpan={5} className="px-4 py-3">
                          <div className="h-8 animate-pulse rounded bg-surface-muted" />
                        </td>
                      </tr>
                    ))
                  : rows.map((c) => {
                      const isNew = c.joinedAt.toMillis() >= todayStart;
                      return (
                        <tr key={c.id} className="transition hover:bg-surface-muted/50">
                          <td className="px-4 py-2.5">
                            <Link href={`/dashboard/brands/${brand.id}/customers/${c.uid}`} className="flex items-center gap-3 font-semibold hover:text-primary">
                              <CustomerAvatar name={c.customerName} src={c.customerPhotoUrl} className="size-9 text-sm" />
                              <span className="truncate">{c.customerName}</span>
                              {isNew && <span className="rounded-full bg-success/15 px-2 text-xs font-semibold text-success">جديد</span>}
                            </Link>
                          </td>
                          <td className="px-4 py-2.5 tabular-nums text-muted" dir="ltr" style={{ textAlign: "right" }}>
                            {formatPhone(c.customerPhone)}
                          </td>
                          <td className="px-4 py-2.5">
                            <StampMeter stamps={c.stamps} required={required} />
                          </td>
                          <td className="px-4 py-2.5 text-muted">{relativeTime(new Date(lastVisit(c)))}</td>
                          <td className="px-4 py-2.5 text-muted">{branchName(c.joinedBranchId)}</td>
                        </tr>
                      );
                    })}
              </tbody>
            </table>
          </div>
          {!loading && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-sm">
              <span className="text-muted">
                {filtered.length} عميل{cards.length >= CUSTOMERS_LIMIT && ` (أحدث ${CUSTOMERS_LIMIT})`}
              </span>
              {pages > 1 && (
                <div className="flex items-center gap-2">
                  <button disabled={current === 0} onClick={() => setPage(current - 1)} className="rounded-md border border-border px-3 py-1.5 disabled:opacity-40">
                    السابق
                  </button>
                  <span className="tabular-nums text-muted">
                    {current + 1} / {pages}
                  </span>
                  <button disabled={current >= pages - 1} onClick={() => setPage(current + 1)} className="rounded-md border border-border px-3 py-1.5 disabled:opacity-40">
                    اللي بعده
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}

export function StampMeter({ stamps, required }: { stamps: number; required: number }) {
  const ready = stamps >= required;
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-20 overflow-hidden rounded-full bg-surface-muted" role="presentation">
        <div className={cn("h-full rounded-full", ready ? "bg-accent" : "bg-primary")} style={{ width: `${Math.min(100, (stamps / required) * 100)}%` }} />
      </div>
      <span className="tabular-nums font-semibold">
        {stamps}/{required}
      </span>
      {ready && <span title="المكافأة جاهزة">🎁</span>}
    </div>
  );
}
