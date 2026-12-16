"use client";

import Link from "next/link";
import { useMemo } from "react";
import { cairoDate, cairoDayStart, DAY_MS, formatDay, formatWeekday, relativeTime } from "@/lib/cairo";
import { cn } from "@/lib/cn";
import { PageHeader, EmptyState, useCurrentBranch, useCurrentBrand } from "./brand-frame";
import { useBranchEvents, useBranchOrders, useNewCustomers, type StampEventDoc } from "./data";
import { Icon, type IconName } from "./icons";
import { useOrders } from "./orders-context";
import { WeeklyChart, type DayPoint } from "./weekly-chart";

const EVENT_LABEL: Record<StampEventDoc["type"], string> = {
  scan: "ختم بالـ Scan",
  order: "طلب من التطبيق ×2",
  manual: "ختم يدوي",
  redeem: "صرف مكافأة 🎁",
};

export function HomePage() {
  const brand = useCurrentBrand();
  const { branch } = useCurrentBranch();
  const { orders: liveOrders } = useOrders();
  const today = cairoDate();
  // بيتحسب مرة لكل يوم (لو اللوحة فضلت مفتوحة بعد نص الليل بتتحدّث)
  const { todayStart, weekStart, yesterdayStart } = useMemo(() => {
    const t = cairoDayStart(new Date(`${today}T12:00:00+02:00`));
    return { todayStart: t, yesterdayStart: new Date(t.getTime() - DAY_MS), weekStart: new Date(t.getTime() - 6 * DAY_MS) };
  }, [today]);

  const branchId = branch?.id ?? null;
  const events = useBranchEvents(brand.id, branchId, weekStart);
  const weekOrders = useBranchOrders(brand.id, branchId, weekStart);
  const newCustomers = useNewCustomers(brand.id, branchId, yesterdayStart);

  const inDay = (ms: number, start: Date) => ms >= start.getTime() && ms < start.getTime() + DAY_MS;
  const count = <T,>(list: T[], at: (x: T) => number, start: Date, keep: (x: T) => boolean = () => true) =>
    list.filter((x) => keep(x) && inDay(at(x), start)).length;
  const sumStamps = (start: Date) =>
    events.data.filter((e) => e.points > 0 && inDay(e.createdAt.toMillis(), start)).reduce((s, e) => s + e.points, 0);
  const evAt = (e: StampEventDoc) => e.createdAt.toMillis();
  const notCancelled = (o: { status: string }) => o.status !== "cancelled";

  const kpis: { label: string; icon: IconName; value: number; prev: number; href?: string }[] = [
    {
      label: "طلبات النهارده",
      icon: "orders",
      value: count(weekOrders.data, (o) => o.createdAt.toMillis(), todayStart, notCancelled),
      prev: count(weekOrders.data, (o) => o.createdAt.toMillis(), yesterdayStart, notCancelled),
      href: "/orders",
    },
    {
      label: "عملاء جداد",
      icon: "users",
      value: count(newCustomers.data, (c) => c.joinedAt.toMillis(), todayStart),
      prev: count(newCustomers.data, (c) => c.joinedAt.toMillis(), yesterdayStart),
      href: "/customers?filter=today",
    },
    { label: "أختام النهارده", icon: "check", value: sumStamps(todayStart), prev: sumStamps(yesterdayStart) },
    {
      label: "مكافآت اتصرفت",
      icon: "scan",
      value: count(events.data, evAt, todayStart, (e) => e.type === "redeem"),
      prev: count(events.data, evAt, yesterdayStart, (e) => e.type === "redeem"),
      href: "/redeem",
    },
  ];

  const days: DayPoint[] = Array.from({ length: 7 }, (_, i) => {
    const start = new Date(weekStart.getTime() + i * DAY_MS);
    return {
      label: i === 6 ? "النهارده" : formatWeekday(new Date(start.getTime() + 12 * 3600 * 1000)),
      full: formatDay(new Date(start.getTime() + 12 * 3600 * 1000)),
      visits: count(events.data, evAt, start, (e) => e.type === "scan" || e.type === "manual"),
      orders: count(weekOrders.data, (o) => o.createdAt.toMillis(), start, notCancelled),
    };
  });

  const pending = liveOrders.filter((o) => o.status === "pending");
  const base = `/dashboard/brands/${brand.id}`;
  const loading = events.loading || weekOrders.loading || newCustomers.loading;

  return (
    <>
      <PageHeader title={`أهلاً 👋`} description={branch ? `ده ملخص فرع ${branch.name} النهارده.` : undefined} />

      {pending.length > 0 && (
        <Link
          href={`${base}/orders`}
          className="mb-6 flex items-center gap-3 rounded-xl border border-accent/40 bg-accent/10 p-4 transition hover:bg-accent/15"
        >
          <span className="grid size-10 place-items-center rounded-full bg-accent text-on-accent">
            <Icon name="orders" />
          </span>
          <span className="flex-1 font-semibold">
            {pending.length === 1 ? "فيه طلب جديد مستني" : `فيه ${pending.length} طلبات جديدة مستنية`}
          </span>
          <span className="text-sm font-medium text-primary">افتح الطلبات ←</span>
        </Link>
      )}

      <section aria-label="أرقام النهارده" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {kpis.map((k) => {
          const diff = k.value - k.prev;
          const tile = (
            <div className="flex h-full flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-soft-sm transition sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-muted">{k.label}</span>
                <span className="grid size-9 place-items-center rounded-lg bg-primary/10 text-primary">
                  <Icon name={k.icon} className="size-[18px]" />
                </span>
              </div>
              <div className={cn("text-3xl font-bold tabular-nums sm:text-4xl", loading && "animate-pulse text-muted")}>{loading ? "—" : k.value}</div>
              <div className="text-xs text-muted">
                {loading ? " " : diff === 0 ? "زي امبارح" : (
                  <span className={diff > 0 ? "font-semibold text-success" : "font-semibold text-danger"}>
                    {diff > 0 ? `▲ ${diff}` : `▼ ${-diff}`} <span className="font-normal text-muted">عن امبارح ({k.prev})</span>
                  </span>
                )}
              </div>
            </div>
          );
          return k.href ? (
            <Link key={k.label} href={base + k.href} className="rounded-xl hover:[&>div]:border-primary/40 hover:[&>div]:shadow-soft-md">
              {tile}
            </Link>
          ) : (
            <div key={k.label}>{tile}</div>
          );
        })}
      </section>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="rounded-xl border border-border bg-surface p-5 shadow-soft-sm">
          <h2 className="mb-4 text-lg font-bold">آخر 7 أيام</h2>
          {loading ? <div className="h-60 animate-pulse rounded-lg bg-surface-muted" /> : <WeeklyChart days={days} />}
        </section>

        <section className="rounded-xl border border-border bg-surface p-5 shadow-soft-sm">
          <h2 className="mb-4 text-lg font-bold">آخر الزيارات</h2>
          {!loading && events.data.length === 0 ? (
            <EmptyState icon="users" title="مفيش زيارات لسه" body="أول ما عميل يعمل Scan للـ QR هيظهر هنا." />
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {events.data.slice(0, 7).map((e) => (
                <li key={e.id}>
                  <Link href={`${base}/customers/${e.uid}`} className="flex items-center gap-3 py-2.5 hover:text-primary">
                    <span
                      className={cn(
                        "grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold",
                        e.type === "redeem" ? "bg-accent/20 text-accent" : "bg-primary/10 text-primary",
                      )}
                    >
                      {e.points > 0 ? `+${e.points}` : "🎁"}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{EVENT_LABEL[e.type]}</span>
                      <span className="text-xs text-muted">{relativeTime(e.createdAt.toDate())}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
