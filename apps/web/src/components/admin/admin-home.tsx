"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { deleteField, doc, updateDoc } from "firebase/firestore";
import { Badge } from "@/components/ui/badge";
import { Button, Spinner } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { BrandLogo } from "@/components/dashboard/brand-logo";
import { EmptyState, PageHeader } from "@/components/dashboard/brand-frame";
import { db, useBrands, type BranchDoc, type BrandDoc } from "@/components/dashboard/data";
import { Icon } from "@/components/dashboard/icons";
import { BrandThemeProvider } from "@/components/theme/brand-theme-provider";
import { formatDate } from "@/lib/cairo";
import { cn } from "@/lib/cn";
import { branchStatus, cairoDaysBetween, STATUS_LABEL, STATUS_TONE, type BranchStatus } from "@/lib/subscription";
import { preselectBranch, useAllBranches, useAllPrivate, useUser, type PrivateRow } from "./admin-data";
import { CreateBranchDialog, CreateBrandDialog, StaffDialog } from "./admin-dialogs";

type Filter = "all" | BranchStatus;
const FILTERS: Filter[] = ["all", "active", "expiring", "grace", "expired", "stopped"];

interface Row {
  branch: BranchDoc;
  priv?: PrivateRow;
  status: BranchStatus;
}

export function AdminHome() {
  const brands = useBrands("all");
  const branches = useAllBranches();
  const privs = useAllPrivate();
  const [now] = useState(() => new Date());
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [dialog, setDialog] = useState<
    | { kind: "brand" }
    | { kind: "branch"; brandId?: string }
    | { kind: "owner"; id: string; name: string }
    | { kind: "manager"; id: string; name: string }
    | null
  >(null);

  const rows = useMemo(() => {
    const privById = new Map(privs.data.map((p) => [p.id, p]));
    return branches.data.map<Row>((b) => {
      const priv = privById.get(b.id);
      return { branch: b, priv, status: branchStatus(b.isActive, priv?.subscription, now) };
    });
  }, [branches.data, privs.data, now]);

  const counts = useMemo(() => {
    const c = Object.fromEntries(FILTERS.map((f) => [f, 0])) as Record<Filter, number>;
    rows.forEach((r) => {
      c.all++;
      c[r.status]++;
    });
    return c;
  }, [rows]);

  const loading = brands.loading || branches.loading || privs.loading;
  const term = q.trim().toLowerCase();
  const visible = brands.data
    .map((brand) => {
      const brandMatch = !term || brand.name.toLowerCase().includes(term);
      const list = rows
        .filter((r) => r.branch.brandId === brand.id)
        .filter((r) => filter === "all" || r.status === filter)
        .filter((r) => brandMatch || r.branch.name.toLowerCase().includes(term) || r.branch.address.toLowerCase().includes(term))
        .sort((a, b) => a.branch.name.localeCompare(b.branch.name, "ar"));
      const show = list.length > 0 || (filter === "all" && brandMatch);
      return { brand, list, show };
    })
    .filter((x) => x.show);

  return (
    <>
      <PageHeader
        title="البراندات والفروع"
        description="كل المحلات على المنصة وحالة اشتراك كل فرع."
        actions={
          <>
            <Button variant="secondary" icon={<Icon name="plus" className="size-4" />} onClick={() => setDialog({ kind: "branch" })} disabled={!brands.data.length}>
              فرع جديد
            </Button>
            <Button icon={<Icon name="plus" className="size-4" />} onClick={() => setDialog({ kind: "brand" })}>
              براند جديد
            </Button>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="البراندات" value={brands.data.length} />
        <Kpi label="الفروع الشغالة" value={counts.active + counts.expiring + counts.grace} />
        <Kpi label="محتاجة تجديد" value={counts.expiring + counts.grace} tone={counts.expiring + counts.grace ? "warning" : undefined} />
        <Kpi label="منتهية أو متوقفة" value={counts.expired + counts.stopped} tone={counts.expired + counts.stopped ? "danger" : undefined} />
      </div>

      <div className="mb-5 flex flex-col gap-3">
        <label className="relative">
          <Icon name="search" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <span className="sr-only">بحث</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="دوّر باسم البراند أو الفرع أو العنوان"
            className="h-11 w-full rounded-md border border-border bg-surface ps-9 pe-3 outline-none focus:border-primary"
          />
        </label>
        <div className="flex flex-wrap gap-2" role="group" aria-label="فلتر الحالة">
          {FILTERS.map((f) => (
            <button
              key={f}
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={cn(
                "flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm",
                filter === f ? "border-primary bg-primary text-on-primary" : "border-border bg-surface hover:border-primary/50",
              )}
            >
              {f === "all" ? "الكل" : STATUS_LABEL[f]}
              <span className={cn("rounded-full px-1.5 text-xs tabular-nums", filter === f ? "bg-on-primary/20" : "bg-surface-muted")}>{counts[f]}</span>
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid place-items-center py-20 text-muted">
          <Spinner className="size-6" />
        </div>
      ) : brands.data.length === 0 ? (
        <EmptyState icon="home" title="مفيش براندات لسه" body="ابدأ بأول براند، وبعدين ضيف فروعه." action={<Button onClick={() => setDialog({ kind: "brand" })}>براند جديد</Button>} />
      ) : visible.length === 0 ? (
        <EmptyState icon="search" title="مفيش نتايج" body="جرّب كلمة تانية أو فلتر تاني." />
      ) : (
        <div className="flex flex-col gap-5">
          {visible.map(({ brand, list }) => (
            <BrandSection
              key={brand.id}
              brand={brand}
              rows={list}
              now={now}
              onAddBranch={() => setDialog({ kind: "branch", brandId: brand.id })}
              onOwner={() => setDialog({ kind: "owner", id: brand.id, name: brand.name })}
              onManager={(b) => setDialog({ kind: "manager", id: b.id, name: b.name })}
            />
          ))}
        </div>
      )}

      <CreateBrandDialog open={dialog?.kind === "brand"} onClose={() => setDialog(null)} />
      <CreateBranchDialog
        open={dialog?.kind === "branch"}
        brands={brands.data}
        brandId={dialog?.kind === "branch" ? dialog.brandId : undefined}
        onClose={() => setDialog(null)}
      />
      <StaffDialog
        open={dialog?.kind === "owner" || dialog?.kind === "manager"}
        kind={dialog?.kind === "manager" ? "manager" : "owner"}
        targetId={dialog && "id" in dialog ? dialog.id : ""}
        targetName={dialog && "name" in dialog ? dialog.name : ""}
        onClose={() => setDialog(null)}
      />
    </>
  );
}

function Kpi({ label, value, tone }: { label: string; value: number; tone?: "warning" | "danger" }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-4 shadow-soft-sm">
      <div className="text-sm text-muted">{label}</div>
      <div className={cn("mt-1 text-3xl font-bold tabular-nums", tone === "warning" && "text-warning", tone === "danger" && "text-danger")}>{value}</div>
    </div>
  );
}

function OwnerEmail({ uid }: { uid?: string }) {
  const { data } = useUser(uid || null);
  if (!uid) return <span className="text-warning">مالوش صاحب</span>;
  return <span dir="ltr">{data?.email ?? "…"}</span>;
}

function BrandSection({
  brand,
  rows,
  now,
  onAddBranch,
  onOwner,
  onManager,
}: {
  brand: BrandDoc;
  rows: Row[];
  now: Date;
  onAddBranch: () => void;
  onOwner: () => void;
  onManager: (b: BranchDoc) => void;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-border bg-surface shadow-soft-sm">
      <header className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3">
        <BrandThemeProvider theme={brand.theme}>
          <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-primary text-xl text-on-primary">
            <BrandLogo src={brand.logo} />
          </span>
        </BrandThemeProvider>
        <div className="min-w-56 flex-1">
          <h2 className="truncate text-lg font-bold">{brand.name}</h2>
          <div className="truncate text-sm text-muted">
            {brand.reward.stampsRequired} ختم = {brand.reward.rewardTitle}
          </div>
          <div className="truncate text-xs text-muted">
            صاحبه: <OwnerEmail uid={brand.ownerId} />
          </div>
        </div>
        <div className="flex flex-wrap gap-1">
          <Link href={`/admin/brands/${brand.id}/design`} className="flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium hover:bg-surface-muted">
            <Icon name="palette" className="size-4" /> التصميم
          </Link>
          <button onClick={onOwner} className="flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium hover:bg-surface-muted">
            <Icon name="users" className="size-4" /> صاحب البراند
          </button>
          <button onClick={onAddBranch} className="flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium text-primary hover:bg-primary/10">
            <Icon name="plus" className="size-4" /> فرع
          </button>
        </div>
      </header>
      {rows.length === 0 ? (
        <button onClick={onAddBranch} className="w-full p-5 text-sm text-muted hover:text-primary">
          البراند ده مالوش فروع لسه — ضيف أول فرع
        </button>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((r) => (
            <BranchRow key={r.branch.id} row={r} now={now} onManager={() => onManager(r.branch)} />
          ))}
        </ul>
      )}
    </section>
  );
}

function BranchRow({ row, now, onManager }: { row: Row; now: Date; onManager: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const { branch, priv, status } = row;
  const end = priv?.subscription?.endDate?.toDate();
  const days = end ? cairoDaysBetween(now, end) : null;

  async function toggle() {
    setBusy(true);
    try {
      await updateDoc(
        doc(db(), "branches", branch.id),
        branch.isActive ? { isActive: false } : { isActive: true, suspendedForSubscription: deleteField() },
      );
      toast({ tone: "info", title: branch.isActive ? `فرع ${branch.name} اتوقف` : `فرع ${branch.name} رجع يشتغل` });
    } catch {
      toast({ tone: "danger", title: "ماتحفظش" });
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  }

  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 text-sm">
      <div className="min-w-40 flex-1">
        <div className="font-semibold">فرع {branch.name}</div>
        <div className="max-w-64 truncate text-xs text-muted">{branch.address}</div>
      </div>
      <div className="w-36">
        <Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>
        {status === "stopped" && branch.suspendedForSubscription && (
          <div className="mt-1 text-xs text-muted">بسبب الاشتراك</div>
        )}
      </div>
      <div className="w-32">
        {end ? (
          <>
            <div className="tabular-nums">{formatDate(end)}</div>
            <div className={cn("text-xs", days! < 0 ? "text-danger" : days! <= 7 ? "text-warning" : "text-muted")}>
              {days! > 0 ? `فاضل ${days} يوم` : days === 0 ? "بيخلص النهارده" : `خلص من ${-days!} يوم`}
            </div>
          </>
        ) : (
          <span className="text-muted">مفيش اشتراك</span>
        )}
      </div>
      <div className="ms-auto flex items-center gap-1">
          <Button
            size="sm"
            variant="secondary"
            icon={<Icon name="shield" className="size-4" />}
            onClick={() => {
              preselectBranch(branch.brandId, branch.id);
              router.push(`/dashboard/brands/${branch.brandId}`);
            }}
          >
            افتح كأدمن
          </Button>
          <Link href={`/admin/subscriptions?branch=${branch.id}`} className="rounded-md px-2.5 py-1.5 text-sm font-medium hover:bg-surface-muted">
            الاشتراك
          </Link>
          <button onClick={onManager} className="rounded-md px-2.5 py-1.5 text-sm font-medium hover:bg-surface-muted">
            مدير
          </button>
          {confirm ? (
            <span className="flex items-center gap-1">
              <Button size="sm" variant={branch.isActive ? "danger" : "primary"} loading={busy} onClick={toggle}>
                {branch.isActive ? "أيوه، وقّفه" : "أيوه، شغّله"}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>
                لأ
              </Button>
            </span>
          ) : (
            <button
              onClick={() => setConfirm(true)}
              title={branch.isActive ? "وقّف الفرع" : "شغّل الفرع"}
              aria-label={branch.isActive ? `وقّف فرع ${branch.name}` : `شغّل فرع ${branch.name}`}
              className={cn("grid size-9 place-items-center rounded-md hover:bg-surface-muted", branch.isActive ? "text-muted hover:text-danger" : "text-success")}
            >
              <Icon name="power" className="size-4" />
            </button>
          )}
      </div>
    </li>
  );
}
