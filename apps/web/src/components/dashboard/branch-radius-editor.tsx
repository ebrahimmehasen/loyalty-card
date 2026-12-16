"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { doc, updateDoc } from "firebase/firestore";
import { Badge } from "@/components/ui/badge";
import { Button, Spinner } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { firebaseClient } from "@/lib/firebase-client";
import { useAuth, type Staff } from "./auth-provider";
import { PageHeader, useCurrentBrand } from "./brand-frame";
import { useBranches, type BranchDoc } from "./data";

// Leaflet بيقرا window وقت الـ import
const RadiusMap = dynamic(() => import("./radius-map"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center text-muted">
      <Spinner className="size-6" />
    </div>
  ),
});

/** نفس حدود validRadius في firestore.rules */
export const RADIUS_MIN = 50;
export const RADIUS_MAX = 2000;
const PRESETS = [100, 300, 500, 1000];

const canEditBranch = (s: Staff | null, b: BranchDoc) =>
  !!s &&
  (s.role === "super_admin" ||
    (s.role === "brand_owner" && s.brandIds.includes(b.brandId)) ||
    (s.role === "branch_manager" && s.branchIds.includes(b.id)));

export function BranchRadiusEditor() {
  const brand = useCurrentBrand();
  const { staff } = useAuth();
  const toast = useToast();
  const { data: all, loading } = useBranches(brand.id);
  // مدير الفرع بيشوف فرعه بس
  const branches = staff?.role === "branch_manager" ? all.filter((b) => staff.branchIds.includes(b.id)) : all;

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);

  const selected = branches.find((b) => b.id === selectedId) ?? branches[0];

  if (loading) {
    return (
      <div className="grid place-items-center py-20 text-muted">
        <Spinner className="size-6" />
      </div>
    );
  }
  if (!selected) return <p className="rounded-lg border border-dashed border-border p-8 text-center text-muted">مفيش فروع.</p>;

  const radiusOf = (b: BranchDoc) => drafts[b.id] ?? b.radiusMeters ?? 300;
  const radius = radiusOf(selected);
  const dirty = drafts[selected.id] !== undefined && drafts[selected.id] !== selected.radiusMeters;
  const editable = canEditBranch(staff, selected);
  const setRadius = (r: number) =>
    setDrafts((d) => ({
      ...d,
      [selected.id]: Math.round(Math.min(RADIUS_MAX, Math.max(RADIUS_MIN, r)) / 10) * 10,
    }));

  async function save() {
    setSaving(true);
    try {
      await updateDoc(doc(firebaseClient().db, "branches", selected.id), {
        radiusMeters: radius,
      });
      setDrafts((d) => Object.fromEntries(Object.entries(d).filter(([id]) => id !== selected.id)));
      toast({
        title: "اتحفظ ✓",
        description: `نطاق فرع ${selected.name} بقى ${radius} متر`,
        tone: "success",
      });
    } catch {
      toast({
        title: "ماتحفظش",
        description: "مش مسموحلك تعدّل الفرع ده، أو النت فاصل",
        tone: "danger",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        title="نطاق القرب"
        description="العميل اللي عنده كارت بيوصله إشعار لما يدخل الدايرة دي. الدايرة الكبيرة بتوصل لناس أكتر بس من مسافة أبعد."
      />
      <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="flex flex-col gap-3">
          <ul className="flex flex-col gap-2">
            {branches.map((b) => (
              <li key={b.id}>
                <button
                  onClick={() => setSelectedId(b.id)}
                  aria-current={b.id === selected.id || undefined}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg border bg-surface p-3 text-start transition",
                    b.id === selected.id ? "border-primary ring-2 ring-primary/20" : "border-border hover:border-primary/50",
                  )}
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary/10 text-lg">📍</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{b.name}</span>
                    <span className="block truncate text-sm text-muted">{b.address}</span>
                  </span>
                  <span className="flex flex-col items-end gap-1">
                    <span dir="ltr" className="text-sm font-semibold tabular-nums">
                      {radiusOf(b)} m
                    </span>
                    {!b.isActive && <Badge tone="warning">موقوف</Badge>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col gap-4">
          <div dir="ltr" className="relative h-[420px] overflow-hidden rounded-xl border border-border bg-surface-muted shadow-soft-sm sm:h-[480px]">
            <RadiusMap
              branches={branches.map((b) => ({
                id: b.id,
                name: b.name,
                lat: b.location.latitude,
                lng: b.location.longitude,
                radius: radiusOf(b),
              }))}
              selectedId={selected.id}
              color={brand.theme.primaryColor}
              onSelect={setSelectedId}
            />
          </div>

          <div className="rounded-xl border border-border bg-surface p-5 shadow-soft-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm text-muted">نطاق القرب لفرع</div>
                <div className="text-lg font-bold">{selected.name}</div>
              </div>
              <div className="flex items-baseline gap-1" dir="ltr">
                <input
                  type="number"
                  min={RADIUS_MIN}
                  max={RADIUS_MAX}
                  step={10}
                  value={radius}
                  disabled={!editable}
                  onChange={(e) => setRadius(Number(e.target.value) || RADIUS_MIN)}
                  aria-label="نصف القطر بالمتر"
                  className="h-11 w-24 rounded-md border border-border bg-surface px-3 text-center text-lg font-bold tabular-nums outline-none focus:border-primary"
                />
                <span className="text-muted">m</span>
              </div>
            </div>

            <input
              type="range"
              dir="ltr"
              min={RADIUS_MIN}
              max={RADIUS_MAX}
              step={10}
              value={radius}
              disabled={!editable}
              onChange={(e) => setRadius(Number(e.target.value))}
              aria-label="نصف القطر"
              className="mt-4 w-full accent-[var(--primary)]"
            />
            <div className="mt-1 flex justify-between text-xs text-muted" dir="ltr">
              <span>{RADIUS_MIN} m</span>
              <span>{RADIUS_MAX} m</span>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p}
                  disabled={!editable}
                  onClick={() => setRadius(p)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-sm transition disabled:opacity-50",
                    radius === p ? "border-primary bg-primary text-on-primary" : "border-border hover:border-primary",
                  )}
                >
                  {p} متر{p === 300 && " (الافتراضي)"}
                </button>
              ))}
            </div>

            {radius < 100 && <p className="mt-3 text-sm text-warning">الموبايلات بتتعامل مع أي نطاق أقل من 100 متر على إنه 100 متر.</p>}

            {editable ? (
              <div className="mt-5 flex items-center gap-3 border-t border-border pt-4">
                <Button onClick={save} loading={saving} disabled={!dirty}>
                  حفظ النطاق
                </Button>
                {dirty && (
                  <Button variant="ghost" onClick={() => setRadius(selected.radiusMeters)}>
                    تراجع
                  </Button>
                )}
                <span className="text-sm text-muted">التطبيق بيحدّث النطاق عند العملاء أول ما يفتحوه.</span>
              </div>
            ) : (
              <p className="mt-5 border-t border-border pt-4 text-sm text-muted">مش مسموحلك تعدّل الفرع ده.</p>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
