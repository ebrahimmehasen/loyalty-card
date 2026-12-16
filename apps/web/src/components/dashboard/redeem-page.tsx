"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { httpsCallable } from "firebase/functions";
import jsQR from "jsqr";
import { Button, Spinner } from "@/components/ui/button";
import { cairoDate, cairoDayStart, relativeTime } from "@/lib/cairo";
import { cn } from "@/lib/cn";
import { firebaseClient } from "@/lib/firebase-client";
import { PageHeader, useCurrentBranch, useCurrentBrand } from "./brand-frame";
import { CustomerAvatar } from "./customer-avatar";
import { useBranchEvents } from "./data";
import { Icon } from "./icons";

interface RedeemResult {
  cardId: string;
  customerName: string;
  customerPhotoUrl?: string;
  rewardTitle: string;
  stampsLeft: number;
  rewardsRedeemed: number;
}

type Outcome = { ok: true; result: RedeemResult } | { ok: false; code: string };

/** أكواد redeemReward (functions/src/reward/redeem.ts) */
const ERRORS: Record<string, { title: string; body: string }> = {
  CODE_EXPIRED: { title: "الكود خلص وقته", body: "الـ QR صالح دقيقتين بس. خلّي العميل يفتحه تاني من التطبيق." },
  CODE_USED: { title: "الكود ده اتصرف قبل كده", body: "كل QR بيتصرف مرة واحدة." },
  INVALID_CODE: { title: "الكود ده مش صح", body: "اتأكد إنه QR المكافأة من تطبيقنا." },
  NOT_ENOUGH_STAMPS: { title: "الأختام لسه مكملتش", body: "العميل محتاج يكمّل الأختام الأول." },
  WRONG_BRAND: { title: "الكارت ده تبع مكان تاني", body: "العميل فتح كارت براند تاني." },
  PERMISSION_DENIED: { title: "مش مسموحلك تصرف هنا", body: "حسابك مش تبع الفرع ده." },
  CARD_NOT_FOUND: { title: "الكارت مش موجود", body: "خلّي العميل يفتح الكارت تاني." },
  INVALID_INPUT: { title: "الكود ده مش صح", body: "اتأكد إنه QR المكافأة من تطبيقنا." },
  NETWORK: { title: "مفيش نت", body: "اتأكد من الإنترنت وجرّب تاني." },
};
const QR_PREFIX = "LCR1:";

export function RedeemPage() {
  const brand = useCurrentBrand();
  const { branch } = useCurrentBranch();
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [busy, setBusy] = useState(false);
  const [manual, setManual] = useState("");
  const [camera, setCamera] = useState<"off" | "starting" | "on" | "denied" | "unsupported">("off");
  const lastCode = useRef<{ code: string; at: number } | null>(null);

  const today = cairoDate();
  const todayStart = useMemo(() => cairoDayStart(new Date(`${today}T12:00:00+02:00`)), [today]);
  const events = useBranchEvents(brand.id, branch?.id ?? null, todayStart);
  const redeemedToday = events.data.filter((e) => e.type === "redeem");

  const redeem = useCallback(
    async (raw: string) => {
      if (!branch || busy) return;
      const code = raw.trim();
      // نفس الـ QR قدّام الكاميرا: مانبعتوش تاني لمدة 4 ثواني
      if (lastCode.current && lastCode.current.code === code && Date.now() - lastCode.current.at < 4000) return;
      lastCode.current = { code, at: Date.now() };
      setBusy(true);
      try {
        const fn = httpsCallable<{ code: string; branchId: string }, RedeemResult>(firebaseClient().functions, "redeemReward");
        const { data } = await fn({ code, branchId: branch.id });
        setOutcome({ ok: true, result: data });
      } catch (e) {
        const err = e as { code?: string; details?: { code?: string } };
        setOutcome({ ok: false, code: err.details?.code ?? (err.code === "functions/unavailable" ? "NETWORK" : "INVALID_CODE") });
      } finally {
        setBusy(false);
      }
    },
    [branch, busy],
  );

  return (
    <>
      <PageHeader title="صرف المكافأة" description={`العميل بيفتح الكارت ويدوس "استخدم المكافأة"، وإنت تعمل Scan للـ QR اللي يظهر عنده. فرع ${branch?.name ?? ""}.`} />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="flex flex-col gap-4">
          {/* الكاميرا بتفضل شغالة والنتيجة بتظهر فوقها، عشان العميل اللي بعده */}
          <div className="relative">
            <Scanner
              camera={camera}
              setCamera={setCamera}
              busy={busy}
              paused={!!outcome || busy}
              onCode={(t) => (t.startsWith(QR_PREFIX) ? redeem(t) : setOutcome({ ok: false, code: "INVALID_CODE" }))}
            />
            {outcome && (
              <div className="absolute inset-0">
                <ResultCard outcome={outcome} onNext={() => setOutcome(null)} />
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (manual.trim()) void redeem(manual).then(() => setManual(""));
            }}
            className="flex gap-2"
          >
            <label className="flex-1">
              <span className="sr-only">الكود</span>
              <input
                value={manual}
                onChange={(e) => setManual(e.target.value)}
                placeholder="قارئ باركود؟ دوس هنا واعمل Scan"
                dir={manual ? "ltr" : "rtl"}
                className="h-11 w-full rounded-md border border-border bg-surface px-3 outline-none placeholder:text-muted/70 focus:border-primary"
              />
            </label>
            <Button type="submit" variant="secondary" loading={busy} disabled={!manual.trim()}>
              اصرف
            </Button>
          </form>
        </section>

        <aside className="self-start rounded-xl border border-border bg-surface p-5 shadow-soft-sm">
          <h2 className="mb-3 font-bold">اتصرف النهارده في الفرع</h2>
          <div className="mb-4 text-4xl font-bold tabular-nums">{events.loading ? "…" : redeemedToday.length}</div>
          {redeemedToday.length === 0 ? (
            <p className="text-sm text-muted">لسه محدش صرف مكافأة النهارده.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border text-sm">
              {redeemedToday.slice(0, 8).map((e) => (
                <li key={e.id} className="flex items-center justify-between py-2">
                  <span>🎁 {brand.reward.rewardTitle}</span>
                  <span className="text-muted">{relativeTime(e.createdAt.toDate())}</span>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </>
  );
}

function Scanner({
  camera,
  setCamera,
  busy,
  paused,
  onCode,
}: {
  paused: boolean;
  camera: "off" | "starting" | "on" | "denied" | "unsupported";
  setCamera: (c: "off" | "starting" | "on" | "denied" | "unsupported") => void;
  busy: boolean;
  onCode: (text: string) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const onCodeRef = useRef(onCode);
  const pausedRef = useRef(paused);
  useEffect(() => {
    onCodeRef.current = onCode;
    pausedRef.current = paused;
  }, [onCode, paused]);

  const stop = useCallback(() => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }, []);

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) return setCamera("unsupported");
    setCamera("starting");
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      if (video.current) {
        video.current.srcObject = stream.current;
        await video.current.play();
      }
      setCamera("on");
    } catch (e) {
      setCamera((e as DOMException).name === "NotAllowedError" ? "denied" : "unsupported");
    }
  }

  // نقرا فريم كل 200ms ونفك الـ QR
  useEffect(() => {
    if (camera !== "on") return;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    const id = window.setInterval(() => {
      const v = video.current;
      if (!v || v.readyState < 2 || pausedRef.current) return;
      const scale = Math.min(1, 640 / v.videoWidth);
      canvas.width = Math.round(v.videoWidth * scale);
      canvas.height = Math.round(v.videoHeight * scale);
      ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const qr = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
      if (qr?.data) onCodeRef.current(qr.data);
    }, 200);
    return () => window.clearInterval(id);
  }, [camera]);

  useEffect(() => stop, [stop]);

  return (
    <div className="relative aspect-[4/3] max-h-[70vh] min-h-[360px] w-full overflow-hidden rounded-xl border border-border bg-[#14110f] shadow-soft-sm">
      <video ref={video} playsInline muted className={cn("size-full object-cover", camera !== "on" && "invisible")} />
      {camera === "on" ? (
        <>
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <div className="relative size-56 rounded-2xl border-4 border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]">
              <span className="absolute inset-x-3 top-1/2 h-0.5 animate-pulse bg-accent" />
            </div>
          </div>
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/70 to-transparent p-4 text-sm text-white">
            <span className="flex items-center gap-2">{busy ? <Spinner /> : "●"} {busy ? "بنتأكد من الكود…" : "وجّه الكاميرا على الـ QR"}</span>
            <button
              onClick={() => {
                stop();
                setCamera("off");
              }}
              className="rounded-md bg-white/15 px-3 py-1.5 hover:bg-white/25"
            >
              اقفل الكاميرا
            </button>
          </div>
        </>
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center text-white">
          <span className="grid size-16 place-items-center rounded-full bg-white/10">
            <Icon name="camera" className="size-8" />
          </span>
          {camera === "denied" ? (
            <>
              <p className="max-w-xs">المتصفح مانع الكاميرا. اسمح بيها من علامة القفل جنب العنوان وجرّب تاني.</p>
              <Button variant="accent" onClick={start}>
                جرّب تاني
              </Button>
            </>
          ) : camera === "unsupported" ? (
            <p className="max-w-xs">مفيش كاميرا هنا. لو عندك قارئ باركود، دوس على الخانة اللي تحت واعمل Scan.</p>
          ) : (
            <>
              <p className="max-w-xs text-white/80">شغّل الكاميرا وخلّي العميل يقرّب الـ QR منها.</p>
              <Button variant="accent" size="lg" onClick={start} loading={camera === "starting"} icon={<Icon name="scan" />}>
                شغّل الكاميرا
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function ResultCard({ outcome, onNext }: { outcome: Outcome; onNext: () => void }) {
  if (outcome.ok) {
    const r = outcome.result;
    return (
      <div className="flex size-full flex-col items-center justify-center gap-4 rounded-xl border-2 border-success bg-surface p-6 text-center">
        <CustomerAvatar name={r.customerName} src={r.customerPhotoUrl} className="size-20 text-2xl ring-4 ring-success/30" />
        <div>
          <div className="text-sm font-semibold text-success">اتصرفت ✓</div>
          <h2 className="mt-1 text-2xl font-bold">{r.customerName}</h2>
          <p className="mt-2 text-lg">
            ادّيله: <strong>{r.rewardTitle}</strong> 🎁
          </p>
          <p className="mt-1 text-sm text-muted">
            دي المكافأة رقم {r.rewardsRedeemed} ليه، وفاضله {r.stampsLeft} ختم على الكارت.
          </p>
        </div>
        <Button size="lg" onClick={onNext}>
          العميل اللي بعده
        </Button>
      </div>
    );
  }
  const e = ERRORS[outcome.code] ?? ERRORS.INVALID_CODE;
  return (
    <div className="flex size-full flex-col items-center justify-center gap-4 rounded-xl border-2 border-danger bg-surface p-6 text-center">
      <span className="grid size-16 place-items-center rounded-full bg-danger text-3xl font-bold text-white">!</span>
      <div>
        <h2 className="text-xl font-bold">{e.title}</h2>
        <p className="mt-1 text-muted">{e.body}</p>
      </div>
      <Button size="lg" variant="secondary" onClick={onNext}>
        جرّب تاني
      </Button>
    </div>
  );
}
