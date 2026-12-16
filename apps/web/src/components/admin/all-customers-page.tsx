"use client";

import { useMemo, useState } from "react";
import { Button, Spinner } from "@/components/ui/button";
import { CustomerAvatar, formatPhone } from "@/components/dashboard/customer-avatar";
import { EmptyState, PageHeader } from "@/components/dashboard/brand-frame";
import { normalizeDigits } from "@/components/dashboard/customers-page";
import { useBrands, type CardDoc } from "@/components/dashboard/data";
import { Icon } from "@/components/dashboard/icons";
import { cairoDate, formatDate, relativeTime } from "@/lib/cairo";
import { cn } from "@/lib/cn";
import { downloadCsv } from "@/lib/csv";
import { ALL_CUSTOMERS_LIMIT, useAllCards, useAllCustomers, type UserDoc } from "./admin-data";

const PAGE = 25;

interface Row {
  user: UserDoc;
  cards: CardDoc[];
  totalStamps: number;
  rewards: number;
  lastVisit?: Date;
}

export function AllCustomersPage() {
  const users = useAllCustomers();
  const cards = useAllCards();
  const brands = useBrands("all");
  const [q, setQ] = useState("");
  const [brandId, setBrandId] = useState("");
  const [page, setPage] = useState(0);
  const [now] = useState(() => new Date());

  const brandName = useMemo(() => new Map(brands.data.map((b) => [b.id, b.name])), [brands.data]);
  const rows = useMemo(() => {
    const byUid = new Map<string, CardDoc[]>();
    cards.data.forEach((c) => byUid.set(c.uid, [...(byUid.get(c.uid) ?? []), c]));
    return users.data
      .map<Row>((user) => {
        const list = byUid.get(user.id) ?? [];
        const last = Math.max(0, ...list.map((c) => c.lastStampAt?.toMillis() ?? 0));
        return {
          user,
          cards: list,
          totalStamps: list.reduce((s, c) => s + (c.totalStampsEver ?? 0), 0),
          rewards: list.reduce((s, c) => s + (c.rewardsRedeemed ?? 0), 0),
          lastVisit: last ? new Date(last) : undefined,
        };
      })
      .sort((a, b) => (b.user.createdAt?.toMillis() ?? 0) - (a.user.createdAt?.toMillis() ?? 0));
  }, [users.data, cards.data]);

  const needle = normalizeDigits(q.trim()).replace(/\s+/g, "").toLowerCase();
  const filtered = rows.filter(
    (r) =>
      (!brandId || r.cards.some((c) => c.brandId === brandId)) &&
      (!needle || r.user.name?.toLowerCase().includes(needle) || (r.user.phone ?? "").replace("+20", "0").includes(needle) || (r.user.phone ?? "").includes(needle)),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const current = Math.min(page, pages - 1);
  const shown = filtered.slice(current * PAGE, current * PAGE + PAGE);

  function exportCsv() {
    downloadCsv(`customers-${cairoDate(now)}${brandId ? `-${brandId}` : ""}.csv`, [
      ["الاسم", "الموبايل", "البراندات", "إجمالي الأختام", "المكافآت", "موافق على الإشعارات", "سجّل يوم", "آخر زيارة"],
      ...filtered.map((r) => [
        r.user.name ?? "",
        r.user.phone ? formatPhone(r.user.phone) : "",
        r.cards.map((c) => `${brandName.get(c.brandId) ?? c.brandId} (${c.stamps})`).join(" | "),
        r.totalStamps,
        r.rewards,
        r.user.notificationsOptIn ? "أيوه" : "لأ",
        r.user.createdAt ? cairoDate(r.user.createdAt.toDate()) : "",
        r.lastVisit ? cairoDate(r.lastVisit) : "",
      ]),
    ]);
  }

  const loading = users.loading || cards.loading;

  return (
    <>
      <PageHeader
        title="كل العملاء"
        description={`كل عملاء المنصة والبراندات اللي مشتركين فيها.${rows.length >= ALL_CUSTOMERS_LIMIT ? ` (بيظهر أول ${ALL_CUSTOMERS_LIMIT} بس)` : ""}`}
        actions={
          <Button variant="secondary" icon={<Icon name="download" className="size-4" />} onClick={exportCsv} disabled={!filtered.length}>
            Export CSV ({filtered.length})
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1">
          <Icon name="search" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <span className="sr-only">بحث</span>
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(0);
            }}
            placeholder="دوّر بالاسم أو رقم الموبايل"
            className="h-11 w-full rounded-md border border-border bg-surface ps-9 pe-3 outline-none focus:border-primary"
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <span className="shrink-0 text-muted">البراند</span>
          <select
            value={brandId}
            onChange={(e) => {
              setBrandId(e.target.value);
              setPage(0);
            }}
            className="h-11 rounded-md border border-border bg-surface px-3 outline-none"
          >
            <option value="">كل البراندات</option>
            {brands.data.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {loading ? (
        <div className="grid place-items-center py-20 text-muted">
          <Spinner className="size-6" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState icon="users" title={rows.length ? "مفيش عملاء بالبحث ده" : "مفيش عملاء لسه"} body={rows.length ? "جرّب اسم أو رقم تاني." : "أول ما عميل يعمل Scan لأي فرع هيظهر هنا."} />
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-soft-sm">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="bg-surface-muted/60 text-xs text-muted">
                <tr>
                  <th className="px-4 py-2.5 text-start font-medium">العميل</th>
                  <th className="px-4 py-2.5 text-start font-medium">الموبايل</th>
                  <th className="px-4 py-2.5 text-start font-medium">البراندات</th>
                  <th className="px-4 py-2.5 text-start font-medium">إجمالي الأختام</th>
                  <th className="px-4 py-2.5 text-start font-medium">آخر زيارة</th>
                  <th className="px-4 py-2.5 text-start font-medium">سجّل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {shown.map((r) => (
                  <tr key={r.user.id}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <CustomerAvatar name={r.user.name ?? "?"} src={r.user.photoUrl} className="size-9" />
                        <div className="min-w-0">
                          <div className="truncate font-semibold">{r.user.name || "من غير اسم"}</div>
                          {!r.user.notificationsOptIn && <div className="text-xs text-muted">الإشعارات مقفولة</div>}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 tabular-nums" dir="ltr">
                      <span className="block text-end">{r.user.phone ? formatPhone(r.user.phone) : "—"}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {r.cards.length === 0 ? (
                          <span className="text-muted">—</span>
                        ) : (
                          r.cards.map((c) => (
                            <span key={c.id} className={cn("rounded-full px-2 py-0.5 text-xs", c.brandId === brandId ? "bg-primary text-on-primary" : "bg-surface-muted")}>
                              {brandName.get(c.brandId) ?? c.brandId} · {c.stamps}
                            </span>
                          ))
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-bold tabular-nums">{r.totalStamps}</td>
                    <td className="px-4 py-3 text-muted">{r.lastVisit ? relativeTime(r.lastVisit, now) : "—"}</td>
                    <td className="px-4 py-3 text-muted">{r.user.createdAt ? formatDate(r.user.createdAt.toDate()) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pages > 1 && (
            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="text-muted">
                {current * PAGE + 1}–{Math.min(filtered.length, (current + 1) * PAGE)} من {filtered.length}
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" disabled={current === 0} onClick={() => setPage(current - 1)}>
                  السابق
                </Button>
                <Button size="sm" variant="secondary" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
                  التالي
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </>
  );
}
