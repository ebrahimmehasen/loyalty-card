"use client";

import dynamic from "next/dynamic";
import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import type { BrandDoc } from "@/components/dashboard/data";
import { Modal } from "@/components/dashboard/modal";
import { readableTextOn } from "@/lib/color";
import { adminErrorText, callAdmin, type StaffResult } from "./admin-data";
import { StaffLinkResult } from "./staff-link";

const RadiusMap = dynamic(() => import("@/components/dashboard/radius-map"), {
  ssr: false,
  loading: () => <div className="size-full animate-pulse bg-surface-muted" />,
});

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function ErrorText({ children }: { children: ReactNode }) {
  return children ? <p className="rounded-md bg-danger/10 p-3 text-sm text-danger">{children}</p> : null;
}

function Actions({ busy, disabled, label, onClose }: { busy: boolean; disabled?: boolean; label: string; onClose: () => void }) {
  return (
    <div className="flex gap-2 border-t border-border pt-4">
      <Button type="submit" loading={busy} disabled={disabled}>
        {label}
      </Button>
      <Button type="button" variant="ghost" onClick={onClose}>
        إلغاء
      </Button>
    </div>
  );
}

function StaffFields({ name, email, setName, setEmail, title }: { name: string; email: string; setName: (v: string) => void; setEmail: (v: string) => void; title: string }) {
  return (
    <fieldset className="flex flex-col gap-3 rounded-lg border border-border p-4">
      <legend className="px-1 text-sm font-semibold">{title}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="الاسم" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
        <Input label="الإيميل" type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={200} />
      </div>
    </fieldset>
  );
}

function Done({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  return (
    <div className="flex flex-col gap-4">
      {children}
      <Button onClick={onClose} className="self-start">
        تمام
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------------------

export function CreateBrandDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} title="براند جديد" onClose={onClose}>
      {open && <CreateBrandForm onClose={onClose} />}
    </Modal>
  );
}

function CreateBrandForm({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState("");
  const [primaryColor, setPrimary] = useState("#6B4226");
  const [accentColor, setAccent] = useState("#E8A33D");
  const [stamps, setStamps] = useState(10);
  const [reward, setReward] = useState("مشروب مجاني");
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ brandId: string; owner: StaffResult } | null>(null);

  const valid = name.trim() && reward.trim() && ownerName.trim() && EMAIL.test(ownerEmail.trim());

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      setResult(
        await callAdmin<object, { brandId: string; owner: StaffResult }>("adminCreateBrand")({
          name: name.trim(),
          primaryColor,
          accentColor,
          stampsRequired: stamps,
          rewardTitle: reward.trim(),
          owner: { name: ownerName.trim(), email: ownerEmail.trim() },
        }),
      );
    } catch (err) {
      setError(adminErrorText(err));
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    return (
      <Done onClose={onClose}>
        <p className="font-semibold text-success">✓ اتعمل براند {name}.</p>
        <StaffLinkResult who="صاحب البراند" result={result.owner} />
        <p className="text-sm text-muted">الخطوة الجاية: ضيف أول فرع، وعدّل اللوجو وشكل الكارت من &quot;التصميم&quot;.</p>
      </Done>
    );
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Input label="اسم البراند" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoFocus />
      <div className="grid grid-cols-2 gap-3">
        <ColorField label="اللون الأساسي" value={primaryColor} onChange={setPrimary} />
        <ColorField label="لون التمييز" value={accentColor} onChange={setAccent} />
      </div>
      <div className="grid grid-cols-[120px_minmax(0,1fr)] gap-3">
        <Input label="عدد الأختام" type="number" min={3} max={30} value={stamps} onChange={(e) => setStamps(Number(e.target.value))} />
        <Input label="المكافأة" value={reward} onChange={(e) => setReward(e.target.value)} maxLength={40} />
      </div>
      <StaffFields title="صاحب البراند" name={ownerName} email={ownerEmail} setName={setOwnerName} setEmail={setOwnerEmail} />
      <ErrorText>{error}</ErrorText>
      <Actions busy={busy} disabled={!valid || stamps < 3 || stamps > 30} label="اعمل البراند" onClose={onClose} />
    </form>
  );
}

export function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">{label}</span>
      <span className="flex h-12 items-center gap-2 rounded-md border border-border bg-surface px-2">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} className="size-8 cursor-pointer rounded border-0 bg-transparent p-0" aria-label={label} />
        <input
          value={value}
          onChange={(e) => /^#[0-9A-Fa-f]{0,6}$/.test(e.target.value) && onChange(e.target.value.toUpperCase())}
          dir="ltr"
          className="w-full bg-transparent font-mono text-sm outline-none"
          aria-label={`${label} (hex)`}
        />
        <span className="hidden rounded px-1.5 py-0.5 text-xs sm:inline" style={{ background: value, color: /^#[0-9A-Fa-f]{6}$/.test(value) ? readableTextOn(value) : undefined }}>
          Aa
        </span>
      </span>
    </label>
  );
}

// ---------------------------------------------------------------------------

/** بيقرا إحداثيات من لينك جوجل ماب أو "30.04, 31.23" */
export function parseLatLng(text: string): { lat: number; lng: number } | null {
  const m = text.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) ?? text.match(/[?&](?:q|query|ll)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/) ?? text.match(/^\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*$/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

export function CreateBranchDialog({ open, brands, brandId, onClose }: { open: boolean; brands: BrandDoc[]; brandId?: string; onClose: () => void }) {
  return (
    <Modal open={open} title="فرع جديد" onClose={onClose} wide>
      {open && <CreateBranchForm brands={brands} initialBrand={brandId} onClose={onClose} />}
    </Modal>
  );
}

function CreateBranchForm({ brands, initialBrand, onClose }: { brands: BrandDoc[]; initialBrand?: string; onClose: () => void }) {
  const [brandId, setBrandId] = useState(initialBrand ?? brands[0]?.id ?? "");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [where, setWhere] = useState("");
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const [radius, setRadius] = useState(300);
  const [months, setMonths] = useState(1);
  const [amount, setAmount] = useState("");
  const [grace, setGrace] = useState(3);
  const [withManager, setWithManager] = useState(false);
  const [mName, setMName] = useState("");
  const [mEmail, setMEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ branchId: string; manager?: StaffResult } | null>(null);

  const brand = brands.find((b) => b.id === brandId);
  const amountNum = amount === "" ? 0 : Number(amount);
  const valid =
    brandId && name.trim() && address.trim() && pos && Number.isInteger(amountNum) && amountNum >= 0 && (!withManager || (mName.trim() && EMAIL.test(mEmail.trim())));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!pos) return;
    setBusy(true);
    setError("");
    try {
      setResult(
        await callAdmin<object, { branchId: string; manager?: StaffResult }>("adminCreateBranch")({
          brandId,
          name: name.trim(),
          address: address.trim(),
          lat: pos.lat,
          lng: pos.lng,
          radiusMeters: radius,
          months,
          graceDays: grace,
          ...(amountNum > 0 ? { amount: amountNum } : {}),
          ...(withManager ? { manager: { name: mName.trim(), email: mEmail.trim() } } : {}),
        }),
      );
    } catch (err) {
      setError(adminErrorText(err));
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    return (
      <Done onClose={onClose}>
        <p className="font-semibold text-success">
          ✓ اتعمل فرع {name} في {brand?.name}، واشتراكه {months === 1 ? "شهر" : months === 12 ? "سنة" : `${months} شهور`}.
        </p>
        {result.manager && <StaffLinkResult who="مدير الفرع" result={result.manager} />}
        <p className="text-sm text-muted">الـ QR بتاع الفرع جاهز للتحميل من إعدادات البراند. والمواعيد الافتراضية 9 الصبح لـ 11 بالليل.</p>
      </Done>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-5 md:grid-cols-2">
      <div className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">البراند</span>
          <select value={brandId} onChange={(e) => setBrandId(e.target.value)} className="h-12 rounded-md border border-border bg-surface px-3 outline-none focus:border-primary">
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <Input label="اسم الفرع" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="مثلاً: مدينة نصر" />
        <Input label="العنوان" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={160} />
        <Input
          label="المكان"
          hint="الصق لينك جوجل ماب أو الإحداثيات، أو دوس على الخريطة"
          dir="ltr"
          value={where}
          onChange={(e) => {
            setWhere(e.target.value);
            const p = parseLatLng(e.target.value);
            if (p) setPos(p);
          }}
          placeholder="30.0444, 31.2357"
        />
        <div className="grid grid-cols-3 gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">الاشتراك</span>
            <select value={months} onChange={(e) => setMonths(Number(e.target.value))} className="h-12 rounded-md border border-border bg-surface px-2 outline-none">
              {[1, 3, 6, 12].map((m) => (
                <option key={m} value={m}>
                  {m === 1 ? "شهر" : m === 12 ? "سنة" : `${m} شهور`}
                </option>
              ))}
            </select>
          </label>
          <Input label="المدفوع (جنيه)" inputMode="numeric" dir="ltr" value={amount} onChange={(e) => /^\d*$/.test(e.target.value) && setAmount(e.target.value)} placeholder="0 = تجربة" />
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">سماح</span>
            <select value={grace} onChange={(e) => setGrace(Number(e.target.value))} className="h-12 rounded-md border border-border bg-surface px-2 outline-none">
              {[0, 1, 3, 7, 14].map((d) => (
                <option key={d} value={d}>
                  {d === 0 ? "من غير" : `${d} ${d === 1 ? "يوم" : "أيام"}`}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <div className="relative h-64 overflow-hidden rounded-lg border border-border md:h-72">
          <RadiusMap
            branches={pos ? [{ id: "new", name: name || "الفرع الجديد", lat: pos.lat, lng: pos.lng, radius }] : []}
            selectedId="new"
            color={brand?.theme.primaryColor ?? "#6B4226"}
            onSelect={() => {}}
            onPick={(lat, lng) => {
              setPos({ lat, lng });
              setWhere(`${lat}, ${lng}`);
            }}
          />
          {!pos && (
            <span className="pointer-events-none absolute inset-x-0 top-3 z-[500] mx-auto w-fit rounded-full bg-surface/95 px-3 py-1 text-xs font-semibold shadow-soft-sm">
              دوس على مكان الفرع
            </span>
          )}
        </div>
        <label className="flex items-center gap-3 text-sm">
          <span className="w-24 shrink-0">نطاق القرب</span>
          <input type="range" dir="ltr" min={50} max={2000} step={50} value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="flex-1" />
          <span className="w-16 text-end tabular-nums">{radius} م</span>
        </label>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={withManager} onChange={(e) => setWithManager(e.target.checked)} className="size-4 accent-[var(--primary)]" />
          ضيف مدير للفرع دلوقتي
        </label>
        {withManager && <StaffFields title="مدير الفرع" name={mName} email={mEmail} setName={setMName} setEmail={setMEmail} />}
      </div>
      <div className="md:col-span-2">
        <ErrorText>{error}</ErrorText>
        <div className="mt-2">
          <Actions busy={busy} disabled={!valid} label="اعمل الفرع" onClose={onClose} />
        </div>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------

export function StaffDialog({
  open,
  kind,
  targetId,
  targetName,
  onClose,
}: {
  open: boolean;
  kind: "owner" | "manager";
  targetId: string;
  targetName: string;
  onClose: () => void;
}) {
  return (
    <Modal open={open} title={kind === "owner" ? `صاحب ${targetName}` : `مدير فرع ${targetName}`} onClose={onClose}>
      {open && <StaffForm kind={kind} targetId={targetId} onClose={onClose} />}
    </Modal>
  );
}

function StaffForm({ kind, targetId, onClose }: { kind: "owner" | "manager"; targetId: string; onClose: () => void }) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<StaffResult | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const staff = { name: name.trim(), email: email.trim() };
      const r =
        kind === "owner"
          ? (await callAdmin<object, { owner: StaffResult }>("adminSetBrandOwner")({ brandId: targetId, owner: staff })).owner
          : (await callAdmin<object, { manager: StaffResult }>("adminAddManager")({ branchId: targetId, manager: staff })).manager;
      setResult(r);
      toast({ tone: "success", title: kind === "owner" ? "اتعيّن صاحب البراند" : "اتضاف مدير الفرع" });
    } catch (err) {
      setError(adminErrorText(err));
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    return (
      <Done onClose={onClose}>
        <StaffLinkResult who={kind === "owner" ? "صاحب البراند" : "مدير الفرع"} result={result} />
      </Done>
    );
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        {kind === "owner"
          ? "لو الإيميل ده عنده حساب صاحب براند، البراند ده بيتضاف لحسابه. لو لأ بنعمله حساب جديد."
          : "المدير بيشوف الفرع ده بس: الطلبات، صرف المكافآت، المنيو، والعملاء."}
      </p>
      <StaffFields title={kind === "owner" ? "صاحب البراند" : "مدير الفرع"} name={name} email={email} setName={setName} setEmail={setEmail} />
      <ErrorText>{error}</ErrorText>
      <Actions busy={busy} disabled={!name.trim() || !EMAIL.test(email.trim())} label="حفظ" onClose={onClose} />
    </form>
  );
}
