"use client";

import { useState } from "react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { cairoDayStart, relativeTime } from "@/lib/cairo";
import { cn } from "@/lib/cn";
import { callFn, firebaseClient } from "@/lib/firebase-client";
import {
  CAMPAIGN_BODY_MAX,
  CAMPAIGN_TITLE_MAX,
  inSegment,
  MAX_BRAND_CAMPAIGNS_PER_DAY,
  segmentLabel,
  type Segment,
  type SegmentType,
} from "@/lib/segments";
import { useAuth } from "./auth-provider";
import { EmptyState, PageHeader, useCurrentBrand } from "./brand-frame";
import { useBrandCards, useCampaigns } from "./data";
import { Icon } from "./icons";
import { PhonePreview } from "./phone-preview";

const SEGMENTS: { type: SegmentType; label: string; hint: string }[] = [
  { type: "all", label: "كل العملاء", hint: "أي حد عنده كارت" },
  { type: "inactive", label: "اللي غايبين", hint: "مزارناش من فترة" },
  { type: "nearReward", label: "قريبين من المكافأة", hint: "فاضلهم 3 أختام أو أقل" },
];
const DAYS = [7, 14, 30, 60];

const ERROR_TEXT: Record<string, string> = {
  DAILY_LIMIT: "اتعدّى حد الحملات في اليوم",
  INVALID: "النص مش مظبوط",
  BRAND_NOT_FOUND: "البراند مش موجود",
};

export function CampaignsPage() {
  const brand = useCurrentBrand();
  const { staff } = useAuth();
  const toast = useToast();
  const cards = useBrandCards(brand.id);
  const history = useCampaigns(brand.id);
  const [segType, setSegType] = useState<SegmentType>("all");
  const [days, setDays] = useState(14);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);

  const segment: Segment = segType === "inactive" ? { type: "inactive", days } : { type: segType };
  const audience = cards.data.filter((c) => inSegment(c, segment, brand.reward.stampsRequired)).length;
  const todayStart = cairoDayStart().getTime();
  const sentToday = history.data.filter((c) => c.status === "sent" && (c.sentAt?.toMillis() ?? 0) >= todayStart).length;
  const limitReached = sentToday >= MAX_BRAND_CAMPAIGNS_PER_DAY;
  const titleOk = title.trim().length > 0 && title.length <= CAMPAIGN_TITLE_MAX;
  const bodyOk = body.trim().length > 0 && body.length <= CAMPAIGN_BODY_MAX;
  const canSend = titleOk && bodyOk && audience > 0 && !limitReached;

  async function send() {
    if (!staff) return;
    setSending(true);
    try {
      const ref = await addDoc(collection(firebaseClient().db, "campaigns"), {
        scope: "brand",
        brandId: brand.id,
        title: title.trim(),
        body: body.trim(),
        segment,
        createdBy: staff.user.uid,
        createdAt: serverTimestamp(),
      });
      await callFn("sendCampaign", { campaignId: ref.id });
      toast({ tone: "success", title: "الإشعار في الطريق 🚀", description: "هتلاقي النتيجة تحت في السجل" });
      setTitle("");
      setBody("");
    } catch {
      toast({ tone: "danger", title: "ماتبعتش", description: "اتأكد من النت وإن النص في الحدود" });
    } finally {
      setSending(false);
      setConfirming(false);
    }
  }

  return (
    <>
      <PageHeader title="التواصل مع العملاء" description="ابعت إشعار لعملاء البراند على موبايلاتهم. بيوصل للي وافقوا على الإشعارات بس." />

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="flex flex-col gap-6">
          <div>
            <h2 className="mb-3 font-bold">1. هتبعت لمين؟</h2>
            <div className="grid gap-3 2xl:grid-cols-3" role="radiogroup" aria-label="الشريحة">
              {SEGMENTS.map((s) => (
                <button
                  key={s.type}
                  role="radio"
                  aria-checked={segType === s.type}
                  onClick={() => setSegType(s.type)}
                  className={cn(
                    "flex items-center gap-3 rounded-lg border bg-surface p-4 text-start transition 2xl:block",
                    segType === s.type ? "border-primary ring-2 ring-primary/20" : "border-border hover:border-primary/50",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn("size-4 shrink-0 rounded-full border-2 2xl:hidden", segType === s.type ? "border-[5px] border-primary" : "border-border")}
                  />
                  <span>
                    <span className="block font-semibold">{s.label}</span>
                    <span className="mt-0.5 block text-sm text-muted">{s.hint}</span>
                  </span>
                </button>
              ))}
            </div>
            {segType === "inactive" && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <span className="text-muted">غايبين من:</span>
                {DAYS.map((d) => (
                  <button
                    key={d}
                    aria-pressed={days === d}
                    onClick={() => setDays(d)}
                    className={cn(
                      "rounded-full border px-3 py-1",
                      days === d ? "border-primary bg-primary text-on-primary" : "border-border hover:border-primary/50",
                    )}
                  >
                    {d} يوم
                  </button>
                ))}
              </div>
            )}
            <p className="mt-3 flex items-center gap-2 text-sm">
              <Icon name="users" className="size-4 text-primary" />
              {cards.loading ? "بنحسب…" : (
                <span>
                  <strong className="tabular-nums">{audience}</strong> عميل في الشريحة دي
                </span>
              )}
            </p>
          </div>

          <div className="flex flex-col gap-4">
            <h2 className="font-bold">2. الرسالة</h2>
            <TextField label="العنوان" value={title} max={CAMPAIGN_TITLE_MAX} onChange={setTitle} placeholder="مثلاً: لاتيه بنص التمن النهارده ☕" />
            <TextField
              label="النص"
              value={body}
              max={CAMPAIGN_BODY_MAX}
              onChange={setBody}
              placeholder="مثلاً: عدّي على أي فرع قبل الساعة 6 واطلب من التطبيق واكسب نقطتين."
              multiline
            />
          </div>

          <div className="border-t border-border pt-5">
            {limitReached ? (
              <p className="rounded-md bg-warning/10 p-3 text-sm text-warning">
                بعتّوا {MAX_BRAND_CAMPAIGNS_PER_DAY} إشعارات النهارده، وده الحد عشان العملاء مايتضايقوش. تقدروا تبعتوا تاني بكرة.
              </p>
            ) : confirming ? (
              <div className="flex flex-wrap items-center gap-3 rounded-lg bg-primary/5 p-4">
                <span className="flex-1 font-medium">
                  هيتبعت لـ {audience} عميل ({segmentLabel(segment)}). مش هينفع ترجع فيه.
                </span>
                <Button onClick={send} loading={sending}>
                  أيوه، ابعت
                </Button>
                <Button variant="ghost" onClick={() => setConfirming(false)}>
                  لأ
                </Button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <Button onClick={() => setConfirming(true)} disabled={!canSend} icon={<Icon name="megaphone" className="size-4" />}>
                  ابعت الإشعار
                </Button>
                <span className="text-sm text-muted">
                  فاضل {MAX_BRAND_CAMPAIGNS_PER_DAY - sentToday} من {MAX_BRAND_CAMPAIGNS_PER_DAY} النهارده
                </span>
              </div>
            )}
          </div>
        </section>

        <aside className="xl:sticky xl:top-24 xl:self-start">
          <PhonePreview title={title.trim() || "العنوان هنا"} body={body.trim() || "نص الإشعار هيظهر هنا."} brandName={brand.name} logo={brand.logo} />
        </aside>
      </div>

      <section className="mt-10">
        <h2 className="mb-4 text-lg font-bold">اللي اتبعت قبل كده</h2>
        {!history.loading && history.data.length === 0 ? (
          <EmptyState icon="megaphone" title="لسه مبعتّوش حاجة" body="أول إشعار هيظهر هنا بعدد اللي وصلهم." />
        ) : (
          <ul className="flex flex-col gap-3">
            {history.data.map((c) => (
              <li key={c.id} className="flex flex-wrap items-start gap-4 rounded-lg border border-border bg-surface p-4">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{c.title}</div>
                  <p className="mt-0.5 line-clamp-2 text-sm text-muted">{c.body}</p>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs text-muted">
                    <Badge tone="neutral">{segmentLabel(c.segment)}</Badge>
                    <span>{c.createdAt ? relativeTime(c.createdAt.toDate()) : "دلوقتي"}</span>
                  </div>
                </div>
                <div className="text-end text-sm">
                  {c.status === "sent" ? (
                    <>
                      <Badge tone="success">اتبعت</Badge>
                      <div className="mt-1.5 text-muted">
                        {c.stats?.targeted === 0 ? (
                          "محدش في الشريحة دي مفعّل الإشعارات"
                        ) : (
                          <>
                            وصل لـ <strong className="tabular-nums text-text">{c.stats?.sent ?? 0}</strong>
                            {c.stats?.targeted !== undefined && <> من {c.stats.targeted} موبايل</>}
                          </>
                        )}
                      </div>
                    </>
                  ) : c.status === "failed" ? (
                    <>
                      <Badge tone="danger">ماتبعتش</Badge>
                      <div className="mt-1.5 text-muted">{ERROR_TEXT[c.error ?? ""] ?? c.error}</div>
                    </>
                  ) : (
                    <Badge tone="warning">بيتبعت…</Badge>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function TextField({
  label,
  value,
  max,
  onChange,
  placeholder,
  multiline,
}: {
  label: string;
  value: string;
  max: number;
  onChange: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
}) {
  const over = value.length > max;
  const cls = "w-full rounded-md border border-border bg-surface px-4 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 placeholder:text-muted/60";
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex items-center justify-between text-sm font-medium">
        {label}
        <span dir="ltr" className={cn("tabular-nums", over ? "font-bold text-danger" : "text-muted")}>
          {value.length}/{max}
        </span>
      </span>
      {multiline ? (
        <textarea value={value} rows={3} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={cn(cls, "resize-y py-3 leading-relaxed")} />
      ) : (
        <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={cn(cls, "h-12")} />
      )}
      {over && <span className="text-sm text-danger">أطول من اللي بيظهر على الموبايل</span>}
    </label>
  );
}
