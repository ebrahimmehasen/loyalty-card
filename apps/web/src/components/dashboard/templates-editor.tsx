"use client";

import { useMemo, useRef, useState } from "react";
import { doc, updateDoc } from "firebase/firestore";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { firebaseClient } from "@/lib/firebase-client";
import {
  BODY_MAX,
  DEFAULT_TEMPLATES,
  fillTemplate,
  TEMPLATE_KEYS,
  TEMPLATE_VARS,
  TITLE_MAX,
  unknownVars,
  type NotificationTemplates,
  type TemplateKey,
  type TemplateVar,
} from "@/lib/notification-templates";
import { canEditBrand, useAuth } from "./auth-provider";
import { PageHeader, useCurrentBrand } from "./brand-frame";
import { useBranches } from "./data";
import { PhonePreview } from "./phone-preview";

const META: Record<TemplateKey, { label: string; when: string }> = {
  normal: { label: "عادي", when: "أي عميل عنده كارت وقرب من فرع" },
  nearReward: {
    label: "قريب من المكافأة",
    when: "فاضله 3 أختام أو أقل على المكافأة",
  },
  winback: { label: "وحشتنا", when: "آخر زيارة من أكتر من 14 يوم" },
};

const VAR_LABEL: Record<TemplateVar, string> = {
  brandName: "اسم المكان",
  branchName: "اسم الفرع",
  firstName: "اسم العميل",
  remaining: "الأختام الفاضلة",
  rewardTitle: "المكافأة",
};

export function TemplatesEditor() {
  const brand = useCurrentBrand();
  const { staff } = useAuth();
  const toast = useToast();
  const { data: branches } = useBranches(brand.id);
  const saved = useMemo(() => ({ ...DEFAULT_TEMPLATES, ...brand.notificationTemplates }), [brand.notificationTemplates]);

  // التعديلات بس؛ الباقي من اللي متخزّن (فلو حد تاني حفظ، اللي ماتعدّلش بيتحدّث لوحده)
  const [edits, setEdits] = useState<Partial<NotificationTemplates>>({});
  const drafts: NotificationTemplates = { ...saved, ...edits };
  const [active, setActive] = useState<TemplateKey>("normal");
  const [saving, setSaving] = useState(false);
  const [sample, setSample] = useState({ firstName: "أحمد", branchId: "" });
  const lastField = useRef<{
    el: HTMLInputElement | HTMLTextAreaElement;
    field: "title" | "body";
  } | null>(null);

  const dirty = TEMPLATE_KEYS.some((k) => drafts[k].title !== saved[k].title || drafts[k].body !== saved[k].body);

  const editable = canEditBrand(staff, brand.id);
  const t = drafts[active];
  const errors = TEMPLATE_KEYS.filter((k) => {
    const d = drafts[k];
    return !d.title.trim() || !d.body.trim() || d.title.length > TITLE_MAX || d.body.length > BODY_MAX;
  });
  const badVars = [...new Set([...unknownVars(t.title), ...unknownVars(t.body)])];

  const branch = branches.find((b) => b.id === sample.branchId) ?? branches[0];
  const required = brand.reward.stampsRequired;
  const vars = {
    brandName: brand.name,
    branchName: branch?.name ?? "وسط البلد",
    firstName: sample.firstName || "أحمد",
    remaining: String(active === "nearReward" ? Math.min(2, required - 1) : Math.max(1, required - 4)),
    rewardTitle: brand.reward.rewardTitle,
  };
  const preview = fillTemplate(t, vars);

  function setField(field: "title" | "body", value: string) {
    setEdits((e) => ({
      ...e,
      [active]: { ...drafts[active], [field]: value },
    }));
  }

  function insertVar(v: TemplateVar) {
    const token = `{${v}}`;
    const target = lastField.current;
    const field = target?.field ?? "body";
    const current = drafts[active][field];
    const el = target?.el;
    const start = el?.selectionStart ?? current.length;
    const end = el?.selectionEnd ?? current.length;
    setField(field, current.slice(0, start) + token + current.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + token.length, start + token.length);
    });
  }

  async function save() {
    setSaving(true);
    try {
      const clean = Object.fromEntries(
        TEMPLATE_KEYS.map((k) => [k, { title: drafts[k].title.trim(), body: drafts[k].body.trim() }]),
      ) as NotificationTemplates;
      await updateDoc(doc(firebaseClient().db, "brands", brand.id), {
        notificationTemplates: clean,
      });
      setEdits({});
      toast({
        title: "اتحفظ ✓",
        description: "القوالب الجديدة هتتبعت من أول إشعار جاي",
        tone: "success",
      });
    } catch {
      toast({
        title: "ماتحفظش",
        description: "اتأكد من النت وإن النصوص في الحدود",
        tone: "danger",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        title="إشعارات القرب"
        description="لما عميل عنده كارت يقرب من فرع، بيوصله إشعار واحد بالكتير في اليوم. السيستم بيختار القالب حسب حالة العميل."
      />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section>
          <div role="tablist" aria-label="القوالب" className="grid grid-cols-3 gap-2 rounded-lg bg-surface-muted p-1">
            {TEMPLATE_KEYS.map((k) => (
              <button
                key={k}
                role="tab"
                aria-selected={active === k}
                onClick={() => setActive(k)}
                className={cn(
                  "relative rounded-md px-2 py-2.5 text-sm font-semibold transition",
                  active === k ? "bg-surface text-text shadow-soft-sm" : "text-muted hover:text-text",
                )}
              >
                {META[k].label}
                {errors.includes(k) && <span className="absolute end-2 top-2 size-2 rounded-full bg-danger" aria-label="فيه مشكلة" />}
              </button>
            ))}
          </div>
          <p className="mt-3 flex items-center gap-2 text-sm text-muted">
            <Badge tone="neutral">بيتبعت لما</Badge> {META[active].when}
          </p>

          <div className="mt-5 flex flex-col gap-5">
            <Field label="العنوان" value={t.title} max={TITLE_MAX}>
              <input
                value={t.title}
                disabled={!editable}
                onChange={(e) => setField("title", e.target.value)}
                onFocus={(e) => (lastField.current = { el: e.currentTarget, field: "title" })}
                onSelect={(e) => (lastField.current = { el: e.currentTarget, field: "title" })}
                className="h-12 w-full rounded-md border border-border bg-surface px-4 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </Field>
            <Field label="النص" value={t.body} max={BODY_MAX}>
              <textarea
                value={t.body}
                disabled={!editable}
                rows={4}
                onChange={(e) => setField("body", e.target.value)}
                onFocus={(e) => (lastField.current = { el: e.currentTarget, field: "body" })}
                onSelect={(e) => (lastField.current = { el: e.currentTarget, field: "body" })}
                className="w-full resize-y rounded-md border border-border bg-surface px-4 py-3 leading-relaxed outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </Field>

            <div>
              <div className="mb-2 text-sm font-medium">ضيف متغيّر (بيتملّى لكل عميل)</div>
              <div className="flex flex-wrap gap-2">
                {TEMPLATE_VARS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    disabled={!editable}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => insertVar(v)}
                    className="rounded-full border border-border bg-surface px-3 py-1.5 text-sm transition hover:border-primary hover:text-primary disabled:opacity-50"
                  >
                    {VAR_LABEL[v]} <code dir="ltr" className="ms-1 text-xs text-muted">{`{${v}}`}</code>
                  </button>
                ))}
              </div>
              {badVars.length > 0 && (
                <p className="mt-2 text-sm text-warning">
                  متغيّر مش معروف ومش هيتملّى: <code dir="ltr">{badVars.map((v) => `{${v}}`).join(" ")}</code>
                </p>
              )}
            </div>

            {!editable && <p className="rounded-md bg-surface-muted p-3 text-sm text-muted">تقدر تشوف القوالب بس. التعديل لصاحب البراند.</p>}
            {editable && (
              <div className="flex flex-wrap items-center gap-3 border-t border-border pt-5">
                <Button onClick={save} loading={saving} disabled={!dirty || errors.length > 0}>
                  حفظ القوالب
                </Button>
                <Button
                  variant="ghost"
                  onClick={() =>
                    setEdits((e) => ({
                      ...e,
                      [active]: DEFAULT_TEMPLATES[active],
                    }))
                  }
                >
                  رجّع النص الأصلي
                </Button>
                {dirty && <span className="text-sm text-muted">فيه تعديلات ماتحفظتش</span>}
              </div>
            )}
          </div>
        </section>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <PhonePreview title={preview.title} body={preview.body} brandName={brand.name} logo={brand.logo} />
          <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <label className="flex flex-col gap-1">
              <span className="text-muted">اسم العميل للتجربة</span>
              <input
                value={sample.firstName}
                onChange={(e) => setSample((s) => ({ ...s, firstName: e.target.value }))}
                className="h-10 rounded-md border border-border bg-surface px-3 outline-none focus:border-primary"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-muted">الفرع</span>
              <select
                value={branch?.id ?? ""}
                onChange={(e) => setSample((s) => ({ ...s, branchId: e.target.value }))}
                className="h-10 rounded-md border border-border bg-surface px-2 outline-none focus:border-primary"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </aside>
      </div>
    </>
  );
}

function Field({ label, value, max, children }: { label: string; value: string; max: number; children: React.ReactNode }) {
  const over = value.length > max;
  const empty = !value.trim();
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex items-center justify-between text-sm font-medium">
        {label}
        <span dir="ltr" className={cn("tabular-nums", over ? "font-bold text-danger" : "text-muted")}>
          {value.length}/{max}
        </span>
      </span>
      {children}
      {(over || empty) && <span className="text-sm text-danger">{empty ? "لازم يبقى فيه نص" : "أطول من اللي بيظهر على الموبايل"}</span>}
    </label>
  );
}
