"use client";

import Link from "next/link";
import { use } from "react";
import { Spinner } from "@/components/ui/button";
import { formatDate, relativeTime } from "@/lib/cairo";
import { cn } from "@/lib/cn";
import { EmptyState, useCurrentBranch, useCurrentBrand } from "./brand-frame";
import { CustomerAvatar, formatPhone } from "./customer-avatar";
import { StampMeter } from "./customers-page";
import { useCard, useCustomerEvents, type StampEventDoc } from "./data";

const TYPE: Record<StampEventDoc["type"], { label: string; tone: string }> = {
  scan: { label: "ختم بالـ Scan", tone: "bg-primary/10 text-primary" },
  order: { label: "طلب من التطبيق ×2", tone: "bg-info/15 text-info" },
  manual: { label: "ختم يدوي", tone: "bg-surface-muted text-text" },
  redeem: { label: "صرف المكافأة", tone: "bg-accent/20 text-accent" },
};

export function CustomerDetail({ params }: { params: Promise<{ uid: string }> }) {
  const { uid } = use(params);
  const brand = useCurrentBrand();
  const { branches } = useCurrentBranch();
  const card = useCard(`${brand.id}_${uid}`);
  const events = useCustomerEvents(brand.id, uid);
  const base = `/dashboard/brands/${brand.id}`;

  if (card.loading) {
    return (
      <div className="grid place-items-center py-20 text-muted">
        <Spinner className="size-6" />
      </div>
    );
  }
  const c = card.data;
  if (!c) return <EmptyState icon="users" title="العميل ده مش موجود" action={<Link href={`${base}/customers`} className="text-primary">ارجع للعملاء</Link>} />;

  const required = brand.reward.stampsRequired;
  const visits = events.data.filter((e) => e.type !== "redeem").length;
  const joinedAt = branches.find((b) => b.id === c.joinedBranchId)?.name ?? "فرع تاني";

  return (
    <>
      <Link href={`${base}/customers`} className="text-sm text-muted hover:text-text">
        العملاء →
      </Link>
      <div className="mt-3 grid gap-6 xl:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="flex flex-col gap-4 self-start rounded-xl border border-border bg-surface p-5 shadow-soft-sm">
          <div className="flex flex-col items-center text-center">
            <CustomerAvatar name={c.customerName} src={c.customerPhotoUrl} className="size-20 text-2xl" />
            <h1 className="mt-3 text-xl font-bold">{c.customerName}</h1>
            {c.customerPhone && (
              <a href={`tel:${c.customerPhone}`} dir="ltr" className="mt-1 text-sm tabular-nums text-primary hover:underline">
                {formatPhone(c.customerPhone)}
              </a>
            )}
          </div>
          <div className="rounded-lg bg-surface-muted/60 p-4">
            <div className="mb-2 text-sm text-muted">الكارت دلوقتي</div>
            <StampMeter stamps={c.stamps} required={required} />
            <p className="mt-2 text-sm">
              {c.stamps >= required ? `المكافأة جاهزة: ${brand.reward.rewardTitle} 🎁` : `فاضله ${required - c.stamps} على ${brand.reward.rewardTitle}`}
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            {[
              ["كل الأختام", c.totalStampsEver],
              ["مكافآت اتصرفت", c.rewardsRedeemed],
              ["زيارات", events.loading ? "…" : visits],
              ["آخر زيارة", c.lastStampAt ? relativeTime(c.lastStampAt.toDate()) : "—"],
            ].map(([k, v]) => (
              <div key={k} className="rounded-lg border border-border p-3">
                <dt className="text-xs text-muted">{k}</dt>
                <dd className="mt-0.5 font-bold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-muted">
            مشترك من {formatDate(c.joinedAt.toDate())} في فرع {joinedAt}
          </p>
        </aside>

        <section className="rounded-xl border border-border bg-surface p-5 shadow-soft-sm">
          <h2 className="mb-4 text-lg font-bold">سجل الزيارات</h2>
          {events.loading ? (
            <div className="h-40 animate-pulse rounded-lg bg-surface-muted" />
          ) : events.data.length === 0 ? (
            <EmptyState icon="users" title="مفيش زيارات" />
          ) : (
            <ol className="relative flex flex-col gap-1 border-s-2 border-border ps-5">
              {events.data.map((e) => (
                <li key={e.id} className="relative py-2">
                  <span className="absolute -start-[27px] top-3.5 size-3 rounded-full border-2 border-surface bg-primary" aria-hidden />
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn("whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", TYPE[e.type].tone)}>{TYPE[e.type].label}</span>
                    <span className="font-bold tabular-nums">{e.points > 0 ? `+${e.points}` : e.points}</span>
                    <span className="text-sm text-muted">فرع {e.branchName ?? branches.find((b) => b.id === e.branchId)?.name ?? "—"}</span>
                    <span className="ms-auto text-sm text-muted">{relativeTime(e.createdAt.toDate())}</span>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </>
  );
}
