"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { Badge } from "@/components/ui/badge";
import { Button, Spinner } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { EmptyState, PageHeader } from "@/components/dashboard/brand-frame";
import { db, useBrands, type BranchDoc } from "@/components/dashboard/data";
import { Icon } from "@/components/dashboard/icons";
import { Modal } from "@/components/dashboard/modal";
import { formatDate, formatEgp, relativeTime } from "@/lib/cairo";
import { cn } from "@/lib/cn";
import { branchStatus, cairoDaysBetween, STATUS_LABEL, STATUS_TONE } from "@/lib/subscription";
import { adminErrorText, callAdmin, useAllBranches, useAllPrivate, useOpenAlerts, usePayments, type AlertDoc, type PrivateRow } from "./admin-data";

export function SubscriptionsPage() {
  const brands = useBrands("all");
  const branches = useAllBranches();
  const privs = useAllPrivate();
  const alerts = useOpenAlerts();
  const params = useSearchParams();
  const router = useRouter();
  const [now] = useState(() => new Date());
  const selectedId = params.get("branch");

  const brandName = useMemo(() => new Map(brands.data.map((b) => [b.id, b.name])), [brands.data]);
  const rows = useMemo(() => {
    const privById = new Map(privs.data.map((p) => [p.id, p]));
    return branches.data
      .map((b) => ({ branch: b, priv: privById.get(b.id) }))
      .sort((a, b) => (a.priv?.subscription?.endDate?.toMillis() ?? 0) - (b.priv?.subscription?.endDate?.toMillis() ?? 0));
  }, [branches.data, privs.data]);
  const selected = rows.find((r) => r.branch.id === selectedId) ?? null;
  const select = (id: string | null) => router.replace(id ? `/admin/subscriptions?branch=${id}` : "/admin/subscriptions", { scroll: false });

  const loading = branches.loading || privs.loading;

  return (
    <>
      <PageHeader title="الاشتراكات" description="كل يوم الساعة 9 الصبح السيستم بيفحص الاشتراكات: بينبّه قبل ما تخلص بـ 7 و3 أيام ويوم، وبيوقف الفرع بعد فترة السماح." />

      <section className="mb-8">
        <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">
          التنبيهات
          {alerts.data.length > 0 && <Badge tone="warning">{alerts.data.length}</Badge>}
        </h2>
        {alerts.loading ? (
          <Spinner />
        ) : alerts.data.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border bg-surface/50 p-5 text-center text-sm text-muted">✓ مفيش تنبيهات مفتوحة. كل الاشتراكات تمام.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {alerts.data.map((a) => (
              <AlertRow key={a.id} alert={a} onPay={() => select(a.branchId)} />
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold">كل الفروع</h2>
        {loading ? (
          <div className="grid place-items-center py-16 text-muted">
            <Spinner className="size-6" />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState icon="calendar" title="مفيش فروع لسه" />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-soft-sm">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="bg-surface-muted/60 text-xs text-muted">
                <tr>
                  <th className="px-4 py-2.5 text-start font-medium">الفرع</th>
                  <th className="px-4 py-2.5 text-start font-medium">الحالة</th>
                  <th className="px-4 py-2.5 text-start font-medium">من</th>
                  <th className="px-4 py-2.5 text-start font-medium">لحد</th>
                  <th className="px-4 py-2.5 text-start font-medium">الدفع</th>
                  <th className="px-4 py-2.5 text-start font-medium">آخر دفعة</th>
                  <th className="px-4 py-2.5">
                    <span className="sr-only">إجراءات</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map(({ branch, priv }) => {
                  const sub = priv?.subscription;
                  const status = branchStatus(branch.isActive, sub, now);
                  const end = sub?.endDate?.toDate();
                  const days = end ? cairoDaysBetween(now, end) : null;
                  return (
                    <tr key={branch.id} className={cn(selectedId === branch.id && "bg-primary/5")}>
                      <td className="px-4 py-3">
                        <div className="font-semibold">فرع {branch.name}</div>
                        <div className="text-xs text-muted">{brandName.get(branch.brandId) ?? branch.brandId}</div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>
                      </td>
                      <td className="px-4 py-3 tabular-nums text-muted">{sub?.startDate ? formatDate(sub.startDate.toDate()) : "—"}</td>
                      <td className="px-4 py-3">
                        {end ? (
                          <>
                            <div className="tabular-nums">{formatDate(end)}</div>
                            <div className={cn("text-xs", days! < 0 ? "text-danger" : days! <= 7 ? "text-warning" : "text-muted")}>
                              {days! > 0 ? `فاضل ${days} يوم` : days === 0 ? "النهارده" : `خلص من ${-days!} يوم`}
                            </div>
                          </>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-3">{sub?.paid ? <Badge tone="success">اتدفع</Badge> : <Badge tone="danger">متدفعش</Badge>}</td>
                      <td className="px-4 py-3 text-muted">{sub?.lastPaymentAt ? relativeTime(sub.lastPaymentAt.toDate(), now) : "—"}</td>
                      <td className="px-4 py-3 text-end">
                        <Button size="sm" variant="secondary" onClick={() => select(branch.id)}>
                          الدفعات
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal open={!!selected} title={selected ? `اشتراك فرع ${selected.branch.name}` : ""} onClose={() => select(null)} wide>
        {selected && <BranchSubscription key={selected.branch.id} branch={selected.branch} priv={selected.priv} brandName={brandName.get(selected.branch.brandId) ?? ""} now={now} />}
      </Modal>
    </>
  );
}

function AlertRow({ alert, onPay }: { alert: AlertDoc; onPay: () => void }) {
  const toast = useToast();
  const suspended = alert.type === "suspended";
  return (
    <li className={cn("flex flex-wrap items-center gap-3 rounded-xl border p-4", suspended ? "border-danger/40 bg-danger/5" : "border-warning/40 bg-warning/5")}>
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-full text-lg", suspended ? "bg-danger text-white" : "bg-warning text-[#2a1d00]")}>
        {suspended ? "⏸" : "⏳"}
      </span>
      <div className="min-w-0 flex-1">
        <div className="font-semibold">
          {alert.brandName} — فرع {alert.branchName}
        </div>
        <div className="text-sm text-muted">
          {suspended
            ? `الفرع اتوقف: الاشتراك خلص يوم ${formatDate(alert.endDate.toDate())} وفترة السماح خلصت.`
            : `الاشتراك بيخلص ${alert.daysLeft === 1 ? "بكرة" : `بعد ${alert.daysLeft} أيام`} (${formatDate(alert.endDate.toDate())}). صاحب البراند وصله إيميل.`}
        </div>
      </div>
      <div className="flex gap-2">
        <Button size="sm" onClick={onPay}>
          سجّل دفعة
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() =>
            updateDoc(doc(db(), "adminAlerts", alert.id), { resolved: true, resolvedAt: serverTimestamp() }).catch(() =>
              toast({ tone: "danger", title: "ماتحفظش" }),
            )
          }
        >
          اتعامل معاه
        </Button>
      </div>
    </li>
  );
}

function BranchSubscription({ branch, priv, brandName, now }: { branch: BranchDoc; priv?: PrivateRow; brandName: string; now: Date }) {
  const payments = usePayments(branch.id);
  const toast = useToast();
  const sub = priv?.subscription;
  const total = payments.data.reduce((s, p) => s + p.amount, 0);

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_300px]">
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-3 gap-3 text-sm">
          <Stat label="البراند" value={brandName} />
          <Stat label="لحد" value={sub?.endDate ? formatDate(sub.endDate.toDate()) : "—"} />
          <Stat label="اتدفع لحد دلوقتي" value={formatEgp(total)} />
        </div>
        <label className="flex items-center gap-3 text-sm">
          <span>فترة السماح بعد ما الاشتراك يخلص:</span>
          <select
            value={sub?.graceDays ?? 0}
            onChange={(e) =>
              updateDoc(doc(db(), "branchPrivate", branch.id), { "subscription.graceDays": Number(e.target.value) })
                .then(() => toast({ tone: "success", title: "اتحفظ ✓" }))
                .catch(() => toast({ tone: "danger", title: "ماتحفظش" }))
            }
            className="h-10 rounded-md border border-border bg-surface px-2 outline-none"
          >
            {[0, 1, 3, 7, 14, 30].map((d) => (
              <option key={d} value={d}>
                {d === 0 ? "من غير سماح" : `${d} ${d === 1 ? "يوم" : "أيام"}`}
              </option>
            ))}
          </select>
        </label>
        <div>
          <h3 className="mb-2 font-bold">سجل المدفوعات</h3>
          {payments.loading ? (
            <Spinner />
          ) : payments.data.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted">مفيش دفعات متسجّلة للفرع ده.</p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border">
              {payments.data.map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                  <span className="font-bold tabular-nums">{formatEgp(p.amount)}</span>
                  <span className="text-muted">
                    {p.months === 12 ? "سنة" : p.months === 1 ? "شهر" : `${p.months} شهور`} · {formatDate(p.periodStart.toDate())} ← {formatDate(p.periodEnd.toDate())}
                  </span>
                  <span className="ms-auto truncate text-xs text-muted">{p.note || relativeTime(p.createdAt.toDate(), now)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <PaymentForm branchId={branch.id} currentEnd={sub?.endDate?.toDate()} now={now} />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-surface-muted p-3">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-0.5 truncate font-bold">{value}</div>
    </div>
  );
}

function PaymentForm({ branchId, currentEnd, now }: { branchId: string; currentEnd?: Date; now: Date }) {
  const toast = useToast();
  const [amount, setAmount] = useState("");
  const [months, setMonths] = useState(1);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const amountNum = Number(amount);
  // نفس extendEnd في functions/src/admin/admin.ts
  const from = currentEnd && currentEnd > now ? currentEnd : now;
  const to = new Date(from);
  to.setUTCMonth(to.getUTCMonth() + months);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await callAdmin<object, { endDate: number; reactivated: boolean }>("adminRecordPayment")({ branchId, amount: amountNum, months, ...(note.trim() ? { note: note.trim() } : {}) });
      toast({
        tone: "success",
        title: "اتسجّلت الدفعة ✓",
        description: `الاشتراك بقى لحد ${formatDate(new Date(r.endDate))}${r.reactivated ? "، والفرع رجع يشتغل" : ""}`,
      });
      setAmount("");
      setNote("");
    } catch (err) {
      toast({ tone: "danger", title: "ماتسجّلتش", description: adminErrorText(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 self-start rounded-xl border border-border bg-surface-muted/50 p-4">
      <h3 className="flex items-center gap-2 font-bold">
        <Icon name="plus" className="size-4" /> سجّل دفعة
      </h3>
      <Input label="المبلغ (جنيه)" inputMode="numeric" dir="ltr" value={amount} onChange={(e) => /^\d*$/.test(e.target.value) && setAmount(e.target.value)} />
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">المدة</span>
        <select value={months} onChange={(e) => setMonths(Number(e.target.value))} className="h-12 rounded-md border border-border bg-surface px-3 outline-none">
          {[1, 3, 6, 12].map((m) => (
            <option key={m} value={m}>
              {m === 1 ? "شهر" : m === 12 ? "سنة" : `${m} شهور`}
            </option>
          ))}
        </select>
      </label>
      <Input label="ملاحظة (اختياري)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="كاش، تحويل، فودافون كاش…" />
      <p className="text-sm text-muted">
        الاشتراك هيبقى لحد <strong className="text-text">{formatDate(to)}</strong>
      </p>
      <Button type="submit" loading={busy} disabled={!amountNum || amountNum < 1}>
        سجّل الدفعة
      </Button>
    </form>
  );
}
