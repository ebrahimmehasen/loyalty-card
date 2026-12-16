"use client";

import { useState } from "react";
import { doc, updateDoc } from "firebase/firestore";
import { QrPosterButton } from "@/components/qr-poster-button";
import { QrPosterPreview } from "@/components/qr-poster-preview";
import { Button, Spinner } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { scanUrl } from "@/lib/config";
import { cn } from "@/lib/cn";
import { firebaseClient } from "@/lib/firebase-client";
import { canEditBrand, useAuth } from "./auth-provider";
import { EmptyState, PageHeader, useCurrentBranch, useCurrentBrand } from "./brand-frame";
import { useBranchPrivate, type BranchDoc } from "./data";

/** نفس حدود validBrandUpdate في firestore.rules */
const MIN_STAMPS = 3;
const MAX_STAMPS = 30;

export function SettingsPage() {
  const brand = useCurrentBrand();
  const { staff } = useAuth();
  const { branches } = useCurrentBranch();
  if (!canEditBrand(staff, brand.id)) {
    return <EmptyState icon="settings" title="الإعدادات لصاحب البراند بس" />;
  }
  return (
    <>
      <PageHeader title="الإعدادات" description={`إعدادات ${brand.name} لكل الفروع.`} />
      <div className="flex flex-col gap-8">
        <RewardForm key={`${brand.reward.stampsRequired}|${brand.reward.rewardTitle}`} />
        <section>
          <h2 className="mb-1 text-lg font-bold">QR الفروع</h2>
          <p className="mb-4 text-sm text-muted">اطبع البوستر A5 وحطه جنب الكاشير. كل فرع ليه QR خاص بيه.</p>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {branches.map((b) => (
              <BranchQr key={b.id} branch={b} />
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

function RewardForm() {
  const brand = useCurrentBrand();
  const toast = useToast();
  const [stamps, setStamps] = useState(brand.reward.stampsRequired);
  const [title, setTitle] = useState(brand.reward.rewardTitle);
  const [saving, setSaving] = useState(false);
  const dirty = stamps !== brand.reward.stampsRequired || title.trim() !== brand.reward.rewardTitle;
  const valid = stamps >= MIN_STAMPS && stamps <= MAX_STAMPS && title.trim().length > 0 && title.length <= 40;

  async function save() {
    setSaving(true);
    try {
      await updateDoc(doc(firebaseClient().db, "brands", brand.id), { reward: { stampsRequired: stamps, rewardTitle: title.trim() } });
      toast({ tone: "success", title: "اتحفظ ✓", description: "الكروت في التطبيق هتتحدّث لوحدها" });
    } catch {
      toast({ tone: "danger", title: "ماتحفظش", description: "اتأكد من النت" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-xl border border-border bg-surface p-5 shadow-soft-sm">
      <h2 className="mb-1 text-lg font-bold">المكافأة</h2>
      <p className="mb-5 text-sm text-muted">العميل بياخد المكافأة لما يكمّل عدد الأختام ده.</p>
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_280px]">
        <div className="flex flex-col gap-5">
          <div>
            <div className="mb-2 flex items-center justify-between text-sm font-medium">
              <span>عدد الأختام</span>
              <span className="text-2xl font-bold tabular-nums">{stamps}</span>
            </div>
            <input
              type="range"
              dir="ltr"
              min={MIN_STAMPS}
              max={MAX_STAMPS}
              value={stamps}
              onChange={(e) => setStamps(Number(e.target.value))}
              aria-label="عدد الأختام"
              className="w-full accent-[var(--primary)]"
            />
            <div className="mt-1 flex justify-between text-xs text-muted" dir="ltr">
              <span>{MIN_STAMPS}</span>
              <span>{MAX_STAMPS}</span>
            </div>
          </div>
          <Input label="المكافأة" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={40} placeholder="مثلاً: مشروب مجاني" />
          {stamps < brand.reward.stampsRequired && (
            <p className="rounded-md bg-warning/10 p-3 text-sm text-warning">
              لو قلّلت العدد، العملاء اللي عندهم {stamps} ختم أو أكتر هيقدروا ياخدوا المكافأة على طول.
            </p>
          )}
          <div className="flex gap-2">
            <Button onClick={save} loading={saving} disabled={!dirty || !valid}>
              حفظ
            </Button>
            {dirty && (
              <Button
                variant="ghost"
                onClick={() => {
                  setStamps(brand.reward.stampsRequired);
                  setTitle(brand.reward.rewardTitle);
                }}
              >
                تراجع
              </Button>
            )}
          </div>
        </div>
        {/* معاينة الكارت */}
        <div className="bg-card-brand rounded-xl p-5 shadow-soft-md">
          <div className="text-sm opacity-80">{brand.name}</div>
          <div className="mt-3 grid grid-cols-5 gap-2">
            {Array.from({ length: stamps }, (_, i) => (
              <span key={i} className={cn("grid aspect-square place-items-center rounded-full border-2 border-current text-xs", i < 3 ? "bg-current/25" : "opacity-50")}>
                {i < 3 ? "☕" : ""}
              </span>
            ))}
          </div>
          <div className="mt-3 text-sm font-semibold">
            فاضلك {Math.max(0, stamps - 3)} على {title.trim() || "المكافأة"}
          </div>
        </div>
      </div>
    </section>
  );
}

function BranchQr({ branch }: { branch: BranchDoc }) {
  const brand = useCurrentBrand();
  const priv = useBranchPrivate(branch.id);
  const token = priv.data?.qrToken;
  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-border bg-surface p-5 shadow-soft-sm">
      <div className="self-stretch">
        <div className="font-bold">فرع {branch.name}</div>
        <div className="truncate text-sm text-muted">{branch.address}</div>
      </div>
      {priv.loading ? (
        <Spinner />
      ) : token ? (
        <>
          <QrPosterPreview brandName={brand.name} branchName={branch.name} theme={brand.theme} logoUrl={brand.logo} url={scanUrl(token)} />
          <QrPosterButton qrToken={token} brandName={brand.name} branchName={branch.name} theme={brand.theme} logoUrl={brand.logo} />
        </>
      ) : (
        <p className="text-sm text-muted">الفرع ده لسه ملوش QR. كلّم الدعم.</p>
      )}
    </div>
  );
}
