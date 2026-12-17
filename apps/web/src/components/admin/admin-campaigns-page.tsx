"use client";

import { useMemo, useState, type FormEvent } from "react";
import { addDoc, collection, deleteDoc, doc, serverTimestamp, Timestamp } from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { Badge } from "@/components/ui/badge";
import { Button, Spinner } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/components/dashboard/auth-provider";
import { EmptyState, PageHeader } from "@/components/dashboard/brand-frame";
import { db, useBrandCards, useBrands } from "@/components/dashboard/data";
import { Icon } from "@/components/dashboard/icons";
import { PhonePreview } from "@/components/dashboard/phone-preview";
import { BrandThemeProvider } from "@/components/theme/brand-theme-provider";
import { DEFAULT_BRAND_THEME } from "@/lib/brand-theme";
import { cairoLocalToDate, dateToCairoLocal, formatDateTime, relativeTime } from "@/lib/cairo";
import { cn } from "@/lib/cn";
import { callFn, firebaseClient } from "@/lib/firebase-client";
import { resizeImage } from "@/lib/image-resize";
import { CAMPAIGN_BODY_MAX, CAMPAIGN_TITLE_MAX, inSegment, segmentLabel, type Segment, type SegmentType } from "@/lib/segments";
import { useAllCustomers, useGlobalCampaigns, type GlobalCampaignDoc } from "./admin-data";

const SEGMENTS: { type: SegmentType; label: string }[] = [
  { type: "all", label: "كل عملاء البراند" },
  { type: "nearReward", label: "القريبين من المكافأة" },
  { type: "inactive", label: "الغايبين" },
];
// نفس isLink في functions/src/campaign/sendCampaign.ts
/** الساعة وقت الضغط (برّه الـ render) */
const clock = () => Date.now();
const isLink = (s: string) => (/^https:\/\/\S+$/.test(s) && s.length <= 500) || (/^\/[A-Za-z0-9/_?=&-]*$/.test(s) && s.length <= 200);

export function AdminCampaignsPage() {
  const { staff } = useAuth();
  const toast = useToast();
  const brands = useBrands("all");
  const customers = useAllCustomers();
  const history = useGlobalCampaigns();

  const [brandId, setBrandId] = useState("");
  const [segType, setSegType] = useState<SegmentType>("all");
  const [days, setDays] = useState(14);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [image, setImage] = useState("");
  const [link, setLink] = useState("");
  const [when, setWhen] = useState<"now" | "later">("now");
  const [at, setAt] = useState(() => dateToCairoLocal(new Date(Date.now() + 60 * 60 * 1000)));
  const [uploading, setUploading] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [now] = useState(() => Date.now());

  const brand = brands.data.find((b) => b.id === brandId);
  const cards = useBrandCards(brandId || null);
  const segment: Segment = brandId ? (segType === "inactive" ? { type: "inactive", days } : { type: segType }) : { type: "all" };
  const audience = useMemo(() => {
    if (!brandId) return customers.data.filter((u) => u.notificationsOptIn).length;
    return cards.data.filter((c) => inSegment(c, segment, brand?.reward.stampsRequired ?? 10)).length;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- segment بيتبني من segType وdays
  }, [brandId, customers.data, cards.data, segType, days, brand]);

  const scheduledAt = when === "later" ? cairoLocalToDate(at) : null;
  const linkOk = !link.trim() || isLink(link.trim());
  const timeOk = when === "now" || (scheduledAt !== null && scheduledAt.getTime() > now + 60_000);
  const valid = title.trim() && body.trim() && title.length <= CAMPAIGN_TITLE_MAX && body.length <= CAMPAIGN_BODY_MAX && linkOk && timeOk && !uploading;

  async function uploadImage(file?: File) {
    if (!file) return;
    setUploading(true);
    try {
      const blob = await resizeImage(file, 1200);
      const r = ref(firebaseClient().storage, `campaigns/${Date.now()}.webp`);
      await uploadBytes(r, blob, { contentType: "image/webp" });
      setImage(await getDownloadURL(r));
    } catch {
      toast({ tone: "danger", title: "الصورة ماترفعتش" });
    } finally {
      setUploading(false);
    }
  }

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!confirm) return setConfirm(true);
    if (scheduledAt && scheduledAt.getTime() <= clock()) {
      setConfirm(false);
      return toast({ tone: "danger", title: "الميعاد ده فات، اختار ميعاد جاي" });
    }
    setBusy(true);
    try {
      const created = await addDoc(collection(db(), "campaigns"), {
        scope: "global",
        ...(brandId ? { brandId } : {}),
        title: title.trim(),
        body: body.trim(),
        ...(image ? { image } : {}),
        ...(link.trim() ? { link: link.trim() } : {}),
        segment,
        ...(scheduledAt ? { status: "scheduled", scheduledAt: Timestamp.fromDate(scheduledAt) } : {}),
        createdBy: staff!.user.uid,
        createdAt: serverTimestamp(),
      });
      // المجدولة بتتبعت من الـ cron (/api/cron/dispatch-campaigns)
      if (!scheduledAt) await callFn("sendCampaign", { campaignId: created.id });
      toast({ tone: "success", title: scheduledAt ? `اتجدول لـ ${formatDateTime(scheduledAt)}` : "الإعلان بيتبعت دلوقتي ✓" });
      setTitle("");
      setBody("");
      setImage("");
      setLink("");
      setConfirm(false);
    } catch {
      toast({ tone: "danger", title: "الإعلان ماتبعتش" });
    } finally {
      setBusy(false);
    }
  }

  const audienceText = brandId ? `${segmentLabel(segment)} في ${brand?.name ?? ""}` : "كل عملاء المنصة الموافقين على الإشعارات";

  return (
    <>
      <PageHeader title="الإعلانات" description="إشعار لكل عملاء المنصة أو لعملاء براند معيّن. بيتبعت على طول أو في ميعاد تحدده." />

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_340px]">
        <form onSubmit={send} className="flex flex-col gap-5 rounded-xl border border-border bg-surface p-5 shadow-soft-sm">
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-2 font-bold">مين يوصله؟</legend>
            <select
              value={brandId}
              onChange={(e) => {
                setBrandId(e.target.value);
                setConfirm(false);
              }}
              className="h-12 rounded-md border border-border bg-surface px-3 outline-none focus:border-primary"
              aria-label="البراند"
            >
              <option value="">كل عملاء المنصة</option>
              {brands.data.map((b) => (
                <option key={b.id} value={b.id}>
                  عملاء {b.name}
                </option>
              ))}
            </select>
            {brandId && (
              <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="الشريحة">
                {SEGMENTS.map((s) => (
                  <button
                    type="button"
                    key={s.type}
                    role="radio"
                    aria-checked={segType === s.type}
                    onClick={() => {
                      setSegType(s.type);
                      setConfirm(false);
                    }}
                    className={cn("rounded-full border px-3 py-1.5 text-sm", segType === s.type ? "border-primary bg-primary text-on-primary" : "border-border hover:border-primary/50")}
                  >
                    {s.label}
                  </button>
                ))}
                {segType === "inactive" && (
                  <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="h-9 rounded-md border border-border bg-surface px-2 text-sm" aria-label="بقالهم قد إيه">
                    {[7, 14, 30, 60].map((d) => (
                      <option key={d} value={d}>
                        {d} يوم أو أكتر
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}
            <p className="text-sm text-muted">
              هيوصل لـ <strong className="tabular-nums text-text">{audience}</strong> {brandId ? "عميل في الشريحة دي (اللي مفعّل الإشعارات بس هيستلم)" : "عميل"}
            </p>
          </fieldset>

          <div className="flex flex-col gap-3 border-t border-border pt-5">
            <Counter label="العنوان" value={title} max={CAMPAIGN_TITLE_MAX}>
              <Input label="العنوان" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={CAMPAIGN_TITLE_MAX} placeholder="عرض الأسبوع ☕" />
            </Counter>
            <Counter label="النص" value={body} max={CAMPAIGN_BODY_MAX}>
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">النص</span>
                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  maxLength={CAMPAIGN_BODY_MAX}
                  rows={3}
                  className="rounded-md border border-border bg-surface p-3 outline-none focus:border-primary"
                />
              </label>
            </Counter>
            <div className="grid gap-3 sm:grid-cols-[auto_minmax(0,1fr)]">
              <label className="relative grid h-24 w-40 cursor-pointer place-items-center overflow-hidden rounded-lg border border-dashed border-border bg-surface-muted text-xs text-muted hover:border-primary">
                {uploading ? (
                  <Spinner />
                ) : image ? (
                  // eslint-disable-next-line @next/next/no-img-element -- معاينة صورة الإعلان
                  <img src={image} alt="" className="size-full object-cover" />
                ) : (
                  <span className="flex flex-col items-center gap-1">
                    <Icon name="image" />
                    صورة (اختياري)
                  </span>
                )}
                <input type="file" accept="image/*" className="sr-only" aria-label="صورة الإعلان" onChange={(e) => uploadImage(e.target.files?.[0])} />
              </label>
              <div className="flex flex-col gap-2">
                <Input
                  label="رابط (اختياري)"
                  dir="ltr"
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  placeholder="/order أو https://…"
                  hint="مسار جوه التطبيق زي /order، أو لينك https"
                  error={linkOk ? undefined : "اكتب مسار زي /order أو لينك https كامل"}
                />
                {image && (
                  <button type="button" onClick={() => setImage("")} className="self-start text-sm text-danger">
                    شيل الصورة
                  </button>
                )}
              </div>
            </div>
          </div>

          <fieldset className="flex flex-col gap-3 border-t border-border pt-5">
            <legend className="mb-2 font-bold">إمتى؟</legend>
            <div className="flex flex-wrap items-center gap-3">
              {(["now", "later"] as const).map((w) => (
                <label key={w} className="flex items-center gap-2 text-sm">
                  <input type="radio" name="when" checked={when === w} onChange={() => setWhen(w)} className="accent-[var(--primary)]" />
                  {w === "now" ? "دلوقتي" : "في ميعاد"}
                </label>
              ))}
              {when === "later" && (
                <input
                  type="datetime-local"
                  value={at}
                  onChange={(e) => setAt(e.target.value)}
                  className="h-10 rounded-md border border-border bg-surface px-2 text-sm"
                  aria-label="الميعاد بتوقيت القاهرة"
                />
              )}
            </div>
            {when === "later" && <p className={cn("text-xs", timeOk ? "text-muted" : "text-danger")}>{timeOk ? "بتوقيت القاهرة. السيستم بيفحص كل 5 دقايق." : "اختار ميعاد جاي"}</p>}
          </fieldset>

          {confirm && (
            <p className="rounded-md bg-warning/10 p-3 text-sm">
              متأكد؟ الإعلان هيوصل لـ <strong>{audienceText}</strong> ({audience}){scheduledAt ? ` يوم ${formatDateTime(scheduledAt)}` : " دلوقتي"}. مينفعش يترجع بعد ما يتبعت.
            </p>
          )}
          <div className="flex gap-2">
            <Button type="submit" loading={busy} disabled={!valid || audience === 0} icon={<Icon name="megaphone" className="size-4" />}>
              {confirm ? "أيوه، ابعت" : scheduledAt ? "جدول الإعلان" : "ابعت الإعلان"}
            </Button>
            {confirm && (
              <Button type="button" variant="ghost" onClick={() => setConfirm(false)}>
                لأ
              </Button>
            )}
          </div>
        </form>

        <aside className="xl:sticky xl:top-24 xl:self-start">
          <BrandThemeProvider theme={brand?.theme ?? DEFAULT_BRAND_THEME}>
            <PhonePreview title={title || "عنوان الإعلان"} body={body || "نص الإعلان هيظهر هنا"} brandName={brand?.name ?? "Loyalty Card"} logo={brand?.logo} image={image || undefined} />
          </BrandThemeProvider>
        </aside>
      </div>

      <section className="mt-10">
        <h2 className="mb-3 text-lg font-bold">الإعلانات اللي فاتت</h2>
        {history.loading ? (
          <Spinner />
        ) : history.data.length === 0 ? (
          <EmptyState icon="megaphone" title="مفيش إعلانات لسه" />
        ) : (
          <ul className="flex flex-col gap-2">
            {history.data.map((c) => (
              <HistoryRow key={c.id} c={c} brandName={brands.data.find((b) => b.id === c.brandId)?.name} now={now} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function Counter({ value, max, children }: { label: string; value: string; max: number; children: React.ReactNode }) {
  return (
    <div className="relative">
      {children}
      <span className={cn("absolute end-0 top-0 text-xs tabular-nums", value.length > max * 0.9 ? "text-warning" : "text-muted")}>
        {value.length}/{max}
      </span>
    </div>
  );
}

function HistoryRow({ c, brandName, now }: { c: GlobalCampaignDoc & { id: string; stats?: { sent: number; opened: number; targeted?: number }; error?: string }; brandName?: string; now: number }) {
  const toast = useToast();
  const sent = c.stats?.sent ?? 0;
  const opened = c.stats?.opened ?? 0;
  const rate = sent ? Math.round((opened / sent) * 100) : 0;
  return (
    <li className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-surface p-4">
      {c.image && (
        // eslint-disable-next-line @next/next/no-img-element -- صورة الإعلان
        <img src={c.image} alt="" className="h-12 w-20 shrink-0 rounded-md object-cover" />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="truncate font-semibold">{c.title}</span>
          {c.status === "scheduled" ? (
            <Badge tone="accent">مجدول</Badge>
          ) : c.status === "failed" ? (
            <Badge tone="danger">ماتبعتش</Badge>
          ) : c.status === "sent" ? (
            <Badge tone="success">اتبعت</Badge>
          ) : (
            <Badge tone="neutral">بيتبعت…</Badge>
          )}
        </div>
        <div className="truncate text-sm text-muted">
          {c.brandId ? `${segmentLabel(c.segment)} · ${brandName ?? c.brandId}` : "كل عملاء المنصة"} ·{" "}
          {c.status === "scheduled" && c.scheduledAt ? `هيتبعت ${formatDateTime(c.scheduledAt.toDate())}` : c.createdAt ? relativeTime(c.createdAt.toDate(), new Date(now)) : ""}
        </div>
      </div>
      {c.status === "sent" && c.stats?.targeted === 0 && <span className="text-sm text-muted">محدش من الجمهور ده مفعّل الإشعارات على موبايله</span>}
      {c.status === "sent" && c.stats?.targeted !== 0 && (
        <dl className="flex gap-5 text-center text-sm">
          <div>
            <dt className="text-xs text-muted">اتبعت</dt>
            <dd className="font-bold tabular-nums">
              {sent}
              {c.stats?.targeted !== undefined && <span className="text-xs font-normal text-muted"> / {c.stats.targeted}</span>}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted">اتفتح</dt>
            <dd className="font-bold tabular-nums">{opened}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">نسبة الفتح</dt>
            <dd className="font-bold tabular-nums">{rate}%</dd>
          </div>
        </dl>
      )}
      {c.status === "scheduled" && (
        <Button
          size="sm"
          variant="ghost"
          onClick={() =>
            deleteDoc(doc(db(), "campaigns", c.id))
              .then(() => toast({ tone: "info", title: "الإعلان اتلغى" }))
              .catch(() => toast({ tone: "danger", title: "مااتلغاش" }))
          }
        >
          إلغاء
        </Button>
      )}
    </li>
  );
}
