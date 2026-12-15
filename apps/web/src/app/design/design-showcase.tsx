"use client";

import { useState, type ReactNode } from "react";
import { BrandThemeProvider } from "@/components/theme/brand-theme-provider";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { StampCardPreview } from "@/components/stamp-card-preview";
import { QrPosterButton } from "@/components/qr-poster-button";
import { QrPosterPreview } from "@/components/qr-poster-preview";
import { scanUrl } from "@/lib/config";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { DEFAULT_BRAND_THEME, type BrandTheme, type StampIcon } from "@/lib/brand-theme";
import { contrastRatio, readableTextOn } from "@/lib/color";

const PRESETS: { name: string; theme: BrandTheme }[] = [
  { name: "الافتراضي", theme: DEFAULT_BRAND_THEME },
  { name: "كافيه نعناع", theme: { primaryColor: "#1F6F5C", accentColor: "#F4D35E", cardBackground: "#1F6F5C", stampIcon: "star" } },
  { name: "دونتس وردي", theme: { primaryColor: "#F7A8C4", accentColor: "#7A2E4A", cardBackground: "#F7A8C4", stampIcon: "donut" } },
  { name: "مطعم ليلي", theme: { primaryColor: "#1B2A41", accentColor: "#E07A5F", cardBackground: "#1B2A41", stampIcon: "cup" } },
  { name: "ليموني", theme: { primaryColor: "#F2E94E", accentColor: "#3D405B", cardBackground: "#F2E94E", stampIcon: "star" } },
];

const SWATCHES = [
  ["primary", "Primary"],
  ["accent", "Accent"],
  ["background", "Background"],
  ["surface", "Surface"],
  ["surface-muted", "Surface muted"],
  ["border", "Border"],
  ["text", "Text"],
  ["muted", "Muted"],
  ["success", "Success"],
  ["danger", "Danger"],
  ["warning", "Warning"],
  ["info", "Info"],
] as const;

const STAMP_ICONS: { value: StampIcon; label: string }[] = [
  { value: "cup", label: "☕ فنجان" },
  { value: "donut", label: "🍩 دونت" },
  { value: "star", label: "★ نجمة" },
];

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-xl font-bold">{title}</h2>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {children}
    </section>
  );
}

export function DesignShowcase() {
  const toast = useToast();
  const [theme, setTheme] = useState<BrandTheme>(DEFAULT_BRAND_THEME);
  const [stamps, setStamps] = useState(6);
  const [phone, setPhone] = useState("");

  const update = (patch: Partial<BrandTheme>) =>
    setTheme((t) => {
      const next = { ...t, ...patch };
      // الكارت بياخد لون الـ primary لو كان ماشي وراه
      if (patch.primaryColor && t.cardBackground === t.primaryColor) next.cardBackground = patch.primaryColor;
      return next;
    });

  const onCard = readableTextOn(theme.cardBackground);
  const cardContrast = contrastRatio(theme.cardBackground, onCard);
  const accentVsCard = contrastRatio(theme.accentColor, theme.cardBackground);
  const phoneError = phone && !/^1[0125]\d{8}$/.test(phone) ? "الرقم لازم يكون 10 أرقام ويبدأ بـ 10 أو 11 أو 12 أو 15" : undefined;

  return (
    <BrandThemeProvider theme={theme}>
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-md bg-primary text-xl text-on-primary">☕</div>
            <div>
              <h1 className="text-lg font-bold leading-tight">نظام التصميم</h1>
              <p className="text-xs text-muted">Loyalty Card · Design System v0.1</p>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-16 px-6 py-12">
        {/* ثيم البراند */}
        <Section title="ثيم البراند" description="غيّر الألوان وشوف الكارت وكل المكونات بتتغير لايف. لون النص بيتظبط أوتوماتيك حسب التباين.">
          <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr]">
            <Card className="space-y-6">
              <div className="flex flex-wrap gap-2">
                {PRESETS.map((p) => (
                  <button
                    key={p.name}
                    onClick={() => setTheme(p.theme)}
                    className="flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 text-sm hover:bg-surface-muted"
                  >
                    <span className="size-4 rounded-full" style={{ background: p.theme.primaryColor }} />
                    {p.name}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <ColorField label="اللون الأساسي" value={theme.primaryColor} onChange={(v) => update({ primaryColor: v })} />
                <ColorField label="لون التمييز" value={theme.accentColor} onChange={(v) => update({ accentColor: v })} />
                <ColorField label="خلفية الكارت" value={theme.cardBackground} onChange={(v) => update({ cardBackground: v })} />
                <div className="flex flex-col gap-1.5">
                  <span className="text-sm font-medium">أيقونة الختم</span>
                  <div className="flex gap-1.5">
                    {STAMP_ICONS.map((i) => (
                      <button
                        key={i.value}
                        onClick={() => update({ stampIcon: i.value })}
                        aria-pressed={theme.stampIcon === i.value}
                        className={`h-12 flex-1 rounded-md border text-sm ${
                          theme.stampIcon === i.value ? "border-primary bg-primary text-on-primary" : "border-border bg-surface"
                        }`}
                      >
                        {i.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div>
                <label className="flex items-center justify-between text-sm font-medium">
                  <span>الأختام</span>
                  <span className="text-muted">{stamps} / 10</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={10}
                  value={stamps}
                  onChange={(e) => setStamps(+e.target.value)}
                  className="mt-2 w-full accent-[var(--primary)]"
                />
              </div>
              <ContrastRow label="نص الكارت" ratio={cardContrast} fg={onCard} bg={theme.cardBackground} />
              <ContrastRow label="الأختام على الكارت" ratio={accentVsCard} fg={theme.accentColor} bg={theme.cardBackground} min={3} />
            </Card>

            <div className="flex flex-col items-center justify-center gap-4 rounded-xl bg-surface-muted p-8">
              <StampCardPreview
                theme={theme}
                brandName="كافيه البُن"
                customerName="أحمد محمود"
                stamps={stamps}
                required={10}
                rewardTitle="مشروب مجاني"
              />
              <p className="text-xs text-muted">معاينة حيّة — الشكل النهائي هيتبني في برومبت 5</p>
            </div>
          </div>
        </Section>

        {/* بوستر الـ QR */}
        <Section title="بوستر الـ QR" description="PDF مقاس A5 جاهز للطباعة بلوجو البراند وألوانه. هيبقى في لوحة الفرع (برومبت 8).">
          <Card className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
            <QrPosterPreview brandName="كافيه البُن" branchName="وسط البلد" theme={theme} url={scanUrl("demo-downtown")} />
            <div className="space-y-3 text-center sm:text-start">
              <p className="text-sm text-muted">الرابط جوه الكود:</p>
              <p className="font-mono text-sm" dir="ltr">{scanUrl("demo-downtown")}</p>
              <QrPosterButton qrToken="demo-downtown" brandName="كافيه البُن" branchName="وسط البلد" theme={theme} />
            </div>
          </Card>
        </Section>

        {/* الألوان */}
        <Section title="الألوان" description="من packages/design-tokens/tokens.json — بدّل الوضع الغامق من فوق.">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {SWATCHES.map(([v, name]) => (
              <div key={v} className="overflow-hidden rounded-lg border border-border bg-surface">
                <div className="h-20" style={{ background: `var(--${v})` }} />
                <div className="p-3">
                  <p className="text-sm font-semibold">{name}</p>
                  <p className="font-mono text-xs text-muted" dir="ltr">--{v}</p>
                </div>
              </div>
            ))}
          </div>
        </Section>

        {/* الخطوط */}
        <Section title="الخطوط" description="IBM Plex Sans Arabic — عناوين Bold ونصوص Regular.">
          <Card className="space-y-4">
            <p className="text-[2rem] font-bold leading-tight">اجمع نقطك واكسب مشروبك ☕</p>
            <p className="text-2xl font-bold">عنوان رئيسي — Headline 24</p>
            <p className="text-xl font-semibold">عنوان فرعي — Title 20</p>
            <p className="text-base">
              نص عادي — Body 16. العميل بيعمل Scan لـ QR الفرع، والكارت بتاعه يتعلّم عليه، ولما يكمّل الأختام ياخد مكافأته.
            </p>
            <p className="text-sm text-muted">نص ثانوي — Small 14</p>
            <p className="text-xs text-muted">تعليق — Caption 12 · English fallback 1234567890</p>
          </Card>
        </Section>

        {/* الأزرار */}
        <Section title="الأزرار">
          <Card className="space-y-6">
            <div className="flex flex-wrap items-center gap-3">
              <Button>أساسي</Button>
              <Button variant="accent">تمييز</Button>
              <Button variant="secondary">ثانوي</Button>
              <Button variant="ghost">شفاف</Button>
              <Button variant="danger">حذف</Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button size="sm">صغير</Button>
              <Button size="md">متوسط</Button>
              <Button size="lg">كبير</Button>
              <Button loading>جاري الحفظ</Button>
              <Button disabled>معطّل</Button>
              <Button icon={<span>📷</span>}>اعمل Scan</Button>
            </div>
            <div className="max-w-sm">
              <Button size="lg" fullWidth>
                كمّل
              </Button>
            </div>
          </Card>
        </Section>

        {/* الحقول */}
        <Section title="الحقول">
          <Card className="grid gap-6 md:grid-cols-2">
            <Input label="الاسم" placeholder="اكتب اسمك" />
            <Input
              label="رقم الموبايل"
              placeholder="10xxxxxxxx"
              inputMode="numeric"
              dir="ltr"
              leading={<span dir="ltr" className="font-medium">+20</span>}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
              error={phoneError}
              hint="هنبعتلك كود تأكيد في رسالة"
            />
            <Input label="بحث" placeholder="ابحث باسم العميل أو الموبايل" leading={<span>🔍</span>} />
            <Input label="حقل فيه خطأ" defaultValue="abc" error="القيمة دي مش صحيحة" />
          </Card>
        </Section>

        {/* الكروت */}
        <Section title="الكروت">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "طلبات النهارده", value: "24", delta: "+12%" },
              { label: "عملاء جداد", value: "8", delta: "+3" },
              { label: "أختام النهارده", value: "61", delta: "+18%" },
              { label: "مكافآت اتصرفت", value: "5", delta: "−1" },
            ].map((k) => (
              <Card key={k.label}>
                <p className="text-sm text-muted">{k.label}</p>
                <div className="mt-2 flex items-end justify-between">
                  <p className="text-3xl font-bold">{k.value}</p>
                  <Badge tone={k.delta.startsWith("−") ? "danger" : "success"}>{k.delta}</Badge>
                </div>
              </Card>
            ))}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardTitle>كارت عادي</CardTitle>
              <CardDescription>Surface أبيض، زوايا 24px، ظل ناعم.</CardDescription>
              <div className="mt-5 flex gap-2">
                <Button size="sm">إجراء</Button>
                <Button size="sm" variant="secondary">إلغاء</Button>
              </div>
            </Card>
            <Card className="flex flex-col items-center justify-center py-10 text-center">
              <div className="grid size-14 place-items-center rounded-full bg-surface-muted text-2xl">📭</div>
              <CardTitle className="mt-4">لسه مفيش طلبات</CardTitle>
              <CardDescription>أول ما عميل يطلب من التطبيق، هيظهر هنا على طول.</CardDescription>
            </Card>
          </div>
        </Section>

        {/* البادجز */}
        <Section title="البادجز">
          <Card className="flex flex-wrap gap-3">
            <Badge tone="accent">×2 نقط</Badge>
            <Badge tone="primary">جديد</Badge>
            <Badge tone="success">شغال</Badge>
            <Badge tone="warning">الاشتراك قرّب يخلص</Badge>
            <Badge tone="danger">منتهي</Badge>
            <Badge tone="neutral">متوقف</Badge>
          </Card>
        </Section>

        {/* التنبيهات */}
        <Section title="التنبيهات (Toasts)">
          <Card className="flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => toast({ tone: "success", title: "الكارت اتعلّم ☕", description: "فاضلك 3 على مشروب مجاني" })}>
              نجاح
            </Button>
            <Button variant="secondary" onClick={() => toast({ tone: "danger", title: "لازم تكون جوه الفرع 📍", description: "قرّب من الفرع وجرّب تاني" })}>
              خطأ
            </Button>
            <Button variant="secondary" onClick={() => toast({ tone: "info", title: "طلب جديد #1042", description: "2 لاتيه، 1 كرواسون" })}>
              معلومة
            </Button>
          </Card>
        </Section>
      </main>
    </BrandThemeProvider>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">{label}</span>
      <span className="flex h-12 items-center gap-3 rounded-md border border-border bg-surface px-3">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} className="size-7 cursor-pointer rounded border-0 bg-transparent p-0" />
        <span className="font-mono text-sm" dir="ltr">{value}</span>
      </span>
    </label>
  );
}

function ContrastRow({ label, ratio, fg, bg, min = 4.5 }: { label: string; ratio: number; fg: string; bg: string; min?: number }) {
  const ok = ratio >= min;
  return (
    <div className="flex items-center justify-between rounded-md bg-surface-muted px-4 py-3">
      <div className="flex items-center gap-3">
        <span className="grid size-9 place-items-center rounded-md text-sm font-bold" style={{ background: bg, color: fg }}>
          أب
        </span>
        <span className="text-sm">{label}</span>
      </div>
      <Badge tone={ok ? "success" : "warning"}>
        {ratio.toFixed(1)}:1 {ok ? "مقروء" : "تباين ضعيف"}
      </Badge>
    </div>
  );
}
