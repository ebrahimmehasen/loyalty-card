"use client";

import Link from "next/link";
import { use, useState } from "react";
import { doc, updateDoc } from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { Badge } from "@/components/ui/badge";
import { Button, Spinner } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { StampCardPreview } from "@/components/stamp-card-preview";
import { BrandThemeProvider } from "@/components/theme/brand-theme-provider";
import { EmptyState, PageHeader } from "@/components/dashboard/brand-frame";
import { db, useBrand, type BrandDoc } from "@/components/dashboard/data";
import { Icon } from "@/components/dashboard/icons";
import { PhonePreview } from "@/components/dashboard/phone-preview";
import type { BrandTheme, StampIcon } from "@/lib/brand-theme";
import { cn } from "@/lib/cn";
import { contrastRatio, readableTextOn } from "@/lib/color";
import { firebaseClient } from "@/lib/firebase-client";
import { resizeImage } from "@/lib/image-resize";
import { DEFAULT_TEMPLATES, fillTemplate } from "@/lib/notification-templates";
import { ColorField } from "./admin-dialogs";

const HEX = /^#[0-9A-Fa-f]{6}$/;
const ICONS: { value: StampIcon; label: string; glyph: string }[] = [
  { value: "cup", label: "فنجان", glyph: "☕" },
  { value: "donut", label: "دونت", glyph: "🍩" },
  { value: "star", label: "نجمة", glyph: "★" },
  { value: "custom", label: "صورة", glyph: "🖼️" },
];

export function BrandDesignEditor({ params }: { params: Promise<{ brandId: string }> }) {
  const { brandId } = use(params);
  const { data: brand, loading } = useBrand(brandId);
  if (loading) {
    return (
      <div className="grid place-items-center py-20 text-muted">
        <Spinner className="size-6" />
      </div>
    );
  }
  if (!brand) return <EmptyState icon="palette" title="البراند ده مش موجود" action={<Link href="/admin">ارجع للبراندات</Link>} />;
  // key: لو حد تاني حفظ، الفورم يبدأ من الجديد
  return <Editor key={JSON.stringify([brand.name, brand.logo, brand.theme])} brand={brand} />;
}

interface Draft {
  name: string;
  logo: string;
  theme: BrandTheme;
}

function Editor({ brand }: { brand: BrandDoc }) {
  const toast = useToast();
  const [draft, setDraft] = useState<Draft>({ name: brand.name, logo: brand.logo ?? "", theme: { ...brand.theme } });
  const [uploading, setUploading] = useState<"logo" | "card" | "stamp" | null>(null);
  const [saving, setSaving] = useState(false);
  const t = draft.theme;
  const setTheme = (patch: Partial<BrandTheme>) =>
    setDraft((d) => {
      const next = { ...d.theme, ...patch };
      // الكارت بيمشي ورا اللون الأساسي لو كان نفسه
      if (patch.primaryColor && d.theme.cardBackground === d.theme.primaryColor) next.cardBackground = patch.primaryColor;
      return { ...d, theme: next };
    });

  const cardIsColor = HEX.test(t.cardBackground);
  const onCard = cardIsColor ? readableTextOn(t.cardBackground) : "#FFFFFF";
  const checks = [
    cardIsColor ? { label: "الكلام على الكارت", ratio: contrastRatio(t.cardBackground, onCard), fg: onCard, bg: t.cardBackground, min: 4.5 } : null,
    HEX.test(t.accentColor) && cardIsColor ? { label: "الأختام على الكارت", ratio: contrastRatio(t.accentColor, t.cardBackground), fg: t.accentColor, bg: t.cardBackground, min: 3 } : null,
    HEX.test(t.primaryColor) ? { label: "الزراير في التطبيق", ratio: contrastRatio(t.primaryColor, readableTextOn(t.primaryColor)), fg: readableTextOn(t.primaryColor), bg: t.primaryColor, min: 4.5 } : null,
  ].filter((c): c is NonNullable<typeof c> => !!c);
  const weak = checks.filter((c) => c.ratio < c.min);

  const valid =
    draft.name.trim().length > 0 && HEX.test(t.primaryColor) && HEX.test(t.accentColor) && (cardIsColor || /^https?:\/\//.test(t.cardBackground)) && (t.stampIcon !== "custom" || !!t.stampIconUrl);
  const dirty = JSON.stringify(draft) !== JSON.stringify({ name: brand.name, logo: brand.logo ?? "", theme: brand.theme });

  async function upload(kind: "logo" | "card" | "stamp", file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast({ tone: "danger", title: "لازم تبقى صورة" });
    setUploading(kind);
    try {
      const blob = await resizeImage(file, kind === "card" ? 1200 : kind === "logo" ? 512 : 256);
      const r = ref(firebaseClient().storage, `brands/${brand.id}/${kind}-${Date.now()}.webp`);
      await uploadBytes(r, blob, { contentType: "image/webp" });
      const url = await getDownloadURL(r);
      if (kind === "logo") setDraft((d) => ({ ...d, logo: url }));
      else if (kind === "card") setTheme({ cardBackground: url });
      else setTheme({ stampIcon: "custom", stampIconUrl: url });
    } catch {
      toast({ tone: "danger", title: "الصورة ماترفعتش" });
    } finally {
      setUploading(null);
    }
  }

  async function save() {
    setSaving(true);
    try {
      const theme: Record<string, string> = {
        primaryColor: t.primaryColor,
        accentColor: t.accentColor,
        cardBackground: t.cardBackground,
        stampIcon: t.stampIcon,
      };
      if (t.stampIcon === "custom" && t.stampIconUrl) theme.stampIconUrl = t.stampIconUrl;
      await updateDoc(doc(db(), "brands", brand.id), { name: draft.name.trim(), logo: draft.logo, theme });
      toast({ tone: "success", title: "اتحفظ ✓", description: "التطبيق واللوحة هيتحدّثوا لوحدهم" });
    } catch {
      toast({ tone: "danger", title: "ماتحفظش" });
    } finally {
      setSaving(false);
    }
  }

  const tpl = fillTemplate(brand.notificationTemplates?.normal ?? DEFAULT_TEMPLATES.normal, {
    brandName: draft.name || brand.name,
    branchName: "وسط البلد",
    firstName: "سارة",
    remaining: "2",
    rewardTitle: brand.reward.rewardTitle,
  });

  return (
    <>
      <PageHeader
        title={`تصميم ${brand.name}`}
        description="الألوان واللوجو وشكل الكارت. التغيير بيظهر في تطبيق العملاء ولوحة البراند أول ما تحفظ."
        actions={
          <>
            <Link href="/admin" className="rounded-md px-3 py-2 text-sm font-medium hover:bg-surface-muted">
              رجوع
            </Link>
            <Button onClick={save} loading={saving} disabled={!dirty || !valid || !!uploading}>
              حفظ التصميم
            </Button>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px] xl:gap-8">
        <div className="flex flex-col gap-6 xl:col-start-1 xl:row-span-2 xl:row-start-1">
          <Section title="الاسم واللوجو">
            <div className="flex items-center gap-4">
              <ImagePick
                label="اللوجو"
                url={draft.logo}
                busy={uploading === "logo"}
                onFile={(f) => upload("logo", f)}
                onClear={() => setDraft((d) => ({ ...d, logo: "" }))}
                round
              />
              <div className="flex-1">
                <Input label="اسم البراند" value={draft.name} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} maxLength={80} />
              </div>
            </div>
          </Section>

          <Section title="الألوان">
            <div className="grid gap-3 sm:grid-cols-2">
              <ColorField label="اللون الأساسي (الزراير والهيدر)" value={t.primaryColor} onChange={(v) => setTheme({ primaryColor: v })} />
              <ColorField label="لون التمييز (الأختام)" value={t.accentColor} onChange={(v) => setTheme({ accentColor: v })} />
            </div>
          </Section>

          <Section title="خلفية الكارت">
            <div className="mb-3 flex gap-2" role="radiogroup" aria-label="نوع الخلفية">
              {(["color", "image"] as const).map((k) => (
                <button
                  key={k}
                  role="radio"
                  aria-checked={(k === "color") === cardIsColor}
                  onClick={() => setTheme({ cardBackground: k === "color" ? t.primaryColor : brand.theme.cardBackground.startsWith("#") ? "" : brand.theme.cardBackground })}
                  className={cn("rounded-full border px-4 py-1.5 text-sm", (k === "color") === cardIsColor ? "border-primary bg-primary text-on-primary" : "border-border hover:border-primary/50")}
                >
                  {k === "color" ? "لون" : "صورة"}
                </button>
              ))}
            </div>
            {cardIsColor ? (
              <div className="max-w-xs">
                <ColorField label="لون الكارت" value={t.cardBackground} onChange={(v) => setTheme({ cardBackground: v })} />
              </div>
            ) : (
              <ImagePick
                label="صورة الكارت"
                url={t.cardBackground}
                busy={uploading === "card"}
                onFile={(f) => upload("card", f)}
                onClear={() => setTheme({ cardBackground: t.primaryColor })}
                wide
              />
            )}
          </Section>

          <Section title="شكل الختم">
            <div className="flex flex-wrap items-center gap-2">
              {ICONS.map((i) => (
                <button
                  key={i.value}
                  aria-pressed={t.stampIcon === i.value}
                  onClick={() => (i.value === "custom" && !t.stampIconUrl ? null : setTheme({ stampIcon: i.value }))}
                  disabled={i.value === "custom" && !t.stampIconUrl}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-lg border px-4 py-2 text-sm disabled:opacity-40",
                    t.stampIcon === i.value ? "border-primary ring-2 ring-primary/20" : "border-border hover:border-primary/50",
                  )}
                >
                  <span className="text-xl">{i.glyph}</span>
                  {i.label}
                </button>
              ))}
              <ImagePick label="ارفع أيقونة" url={t.stampIconUrl ?? ""} busy={uploading === "stamp"} onFile={(f) => upload("stamp", f)} small />
            </div>
            <p className="mt-2 text-xs text-muted">الأيقونة المرفوعة الأفضل تبقى PNG بخلفية شفافة ولون واحد.</p>
          </Section>

          <Section title="التباين">
            {!cardIsColor && (
              <p className="mb-2 rounded-md bg-warning/10 p-3 text-sm text-warning">
                الكارت عليه صورة: الكلام عليه بيبقى أبيض. اختار صورة غامقة ومش مزحومة عشان الكلام والأختام يبانوا.
              </p>
            )}
            <div className="flex flex-col gap-2">
              {checks.map((c) => (
                <div key={c.label} className="flex items-center justify-between rounded-md bg-surface-muted px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className="grid size-9 place-items-center rounded-md text-sm font-bold" style={{ background: c.bg, color: c.fg }}>
                      أب
                    </span>
                    <span className="text-sm">{c.label}</span>
                  </div>
                  <Badge tone={c.ratio >= c.min ? "success" : "warning"}>
                    {c.ratio.toFixed(1)}:1 {c.ratio >= c.min ? "مقروء" : "تباين ضعيف"}
                  </Badge>
                </div>
              ))}
            </div>
            {weak.length > 0 && <p className="mt-2 text-sm text-warning">⚠️ فيه ألوان قريبة من بعض: ممكن تحفظ، بس العملاء ممكن يلاقوا صعوبة يقروا الكارت.</p>}
          </Section>
        </div>

          <BrandThemeProvider theme={{ ...t, cardBackground: t.cardBackground || t.primaryColor, logoUrl: draft.logo || undefined }} className="contents">
            {/* تحت xl: الكارت فوق الفورم عشان التغيير يبان، والإشعار تحت */}
            <div className="order-first rounded-xl bg-surface-muted p-5 xl:order-none xl:col-start-2 xl:row-start-1 xl:self-start">
              <div className="mb-3 text-sm font-semibold text-muted">كارت العميل</div>
              <StampCardPreview
                theme={{ ...t, logoUrl: draft.logo || undefined }}
                brandName={draft.name || brand.name}
                customerName="سارة أحمد"
                stamps={Math.min(6, brand.reward.stampsRequired - 1)}
                required={brand.reward.stampsRequired}
                rewardTitle={brand.reward.rewardTitle}
              />
            </div>
            <div className="rounded-xl bg-surface-muted p-5 xl:col-start-2 xl:row-start-2 xl:self-start">
              <div className="mb-3 text-sm font-semibold text-muted">إشعار القرب</div>
              <PhonePreview title={tpl.title} body={tpl.body} brandName={draft.name || brand.name} logo={draft.logo} />
            </div>
          </BrandThemeProvider>
      </div>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-surface p-5 shadow-soft-sm">
      <h2 className="mb-4 font-bold">{title}</h2>
      {children}
    </section>
  );
}

function ImagePick({
  label,
  url,
  busy,
  onFile,
  onClear,
  round,
  wide,
  small,
}: {
  label: string;
  url: string;
  busy: boolean;
  onFile: (f?: File) => void;
  onClear?: () => void;
  round?: boolean;
  wide?: boolean;
  small?: boolean;
}) {
  return (
    <div className="flex items-center gap-3">
      <label
        className={cn(
          "relative grid shrink-0 cursor-pointer place-items-center overflow-hidden border border-dashed border-border bg-surface-muted text-muted hover:border-primary",
          round ? "size-20 rounded-full" : wide ? "aspect-[1.6/1] w-56 rounded-lg" : small ? "size-16 rounded-lg" : "size-20 rounded-lg",
        )}
      >
        {busy ? (
          <Spinner />
        ) : url && !url.startsWith("#") ? (
          // eslint-disable-next-line @next/next/no-img-element -- معاينة الصورة المرفوعة
          <img src={url} alt="" className={cn("size-full", small ? "object-contain p-2" : "object-cover")} />
        ) : (
          <span className="flex flex-col items-center gap-1 px-1 text-center text-xs">
            <Icon name="image" />
            {label}
          </span>
        )}
        <input type="file" accept="image/*" className="sr-only" aria-label={label} onChange={(e) => onFile(e.target.files?.[0])} />
      </label>
      {onClear && url && !url.startsWith("#") && (
        <button type="button" onClick={onClear} className="text-sm text-danger">
          شيل الصورة
        </button>
      )}
    </div>
  );
}
