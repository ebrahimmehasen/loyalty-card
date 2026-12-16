import type { Metadata } from "next";
import { Suspense } from "react";
import { BrandThemeProvider } from "@/components/theme/brand-theme-provider";
import { StampCardPreview } from "@/components/stamp-card-preview";
import { siteConfig } from "@/lib/config";
import { getBranchByToken } from "@/lib/server/branch-by-token";

/**
 * صفحة الـ QR للي معندوش التطبيق.
 * لو التطبيق متسطّب، الـ App Link بيفتحه على طول ومش بيوصل هنا.
 */
export async function generateMetadata({ params }: PageProps<"/s/[token]">): Promise<Metadata> {
  const { token } = await params;
  const info = await getBranchByToken(token);
  return {
    title: info ? `${info.brandName} · ${info.branchName}` : "Loyalty Card",
    description: "اعمل Scan واجمع نقطك ☕",
    robots: { index: false },
  };
}

export default function ScanLandingPage({ params }: PageProps<"/s/[token]">) {
  return (
    <Suspense fallback={<LandingSkeleton />}>
      <Landing params={params} />
    </Suspense>
  );
}

async function Landing({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const info = await getBranchByToken(token);
  if (!info) return <InvalidCode />;

  return (
    <BrandThemeProvider theme={info.theme} className="min-h-dvh bg-background">
      {/* هيدر بلون البراند */}
      <div className="bg-primary text-on-primary">
        <div className="mx-auto max-w-md px-6 pt-10 pb-24 text-center">
          <div className="mx-auto grid size-20 place-items-center overflow-hidden rounded-full bg-accent text-4xl text-on-accent shadow-soft-lg ring-4 ring-white/20">
            {info.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={info.logoUrl} alt="" className="size-full object-cover" />
            ) : (
              "☕"
            )}
          </div>
          <h1 className="mt-5 text-3xl font-bold">{info.brandName}</h1>
          <p className="mt-1 opacity-85">فرع {info.branchName}</p>
        </div>
      </div>

      <main className="mx-auto -mt-16 max-w-md space-y-6 px-6 pb-12">
        <div className="flex justify-center">
          <StampCardPreview
            theme={info.theme}
            brandName={info.brandName}
            customerName="كارتك هنا"
            stamps={1}
            required={Math.min(info.stampsRequired, 10)}
            rewardTitle={info.rewardTitle}
          />
        </div>

        {!info.isActive && (
          <div className="rounded-lg border border-warning/30 bg-warning/10 p-4 text-center text-sm text-warning">
            الفرع ده مش بيعلّم كروت دلوقتي. جرّب فرع تاني من {info.brandName}.
          </div>
        )}

        <section className="rounded-xl border border-border bg-surface p-6 text-center shadow-soft-md">
          <h2 className="text-xl font-bold">اعمل Scan واجمع نقطك ☕</h2>
          <p className="mt-2 text-muted">
            حمّل التطبيق عشان تجمع أختام في {info.brandName}
            {info.rewardTitle ? ` وتاخد ${info.rewardTitle}` : ""}.
          </p>

          <div className="mt-6 grid gap-3">
            <StoreButton href={siteConfig.playStoreUrl} label="Google Play" sub="حمّله من" icon={<PlayIcon />} />
            <StoreButton href={siteConfig.appStoreUrl} label="App Store" sub="حمّله من" icon={<AppleIcon />} />
          </div>

          <div className="mt-6 flex items-start gap-3 rounded-lg bg-surface-muted p-4 text-start text-sm">
            <span className="text-lg">📱</span>
            <p>
              <b>بعد التسطيب</b> افتح التطبيق واعمل Scan للـ QR تاني من جوّاه عشان الكارت يتعلّم.
            </p>
          </div>
        </section>

        <p className="text-center text-xs text-muted">{info.address}</p>
      </main>
    </BrandThemeProvider>
  );
}

function StoreButton({ href, label, sub, icon }: { href: string; label: string; sub: string; icon: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="flex h-14 items-center justify-center gap-3 rounded-md bg-text px-5 text-background shadow-soft-sm transition hover:opacity-90 active:scale-[0.98]"
    >
      <span className="size-6">{icon}</span>
      <span className="flex flex-col items-start leading-tight" dir="ltr">
        <span className="text-[11px] opacity-75" dir="rtl">{sub}</span>
        <span className="text-lg font-semibold">{label}</span>
      </span>
    </a>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className="size-full">
      <path d="M4 2.5v19a1 1 0 0 0 1.5.86l16-9.5a1 1 0 0 0 0-1.72l-16-9.5A1 1 0 0 0 4 2.5Z" />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className="size-full">
      <path d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.8 1.2 1.8 2.6 3.1 2.6 1.2 0 1.7-.8 3.2-.8s1.9.8 3.2.8c1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8 0 0-2.6-1-2.6-3.9ZM13.9 4.9c.7-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1 .1 2.1-.6 2.8-1.4Z" />
    </svg>
  );
}

function InvalidCode() {
  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div className="max-w-sm text-center">
        <div className="mx-auto grid size-16 place-items-center rounded-full bg-surface-muted text-3xl">🔍</div>
        <h1 className="mt-5 text-2xl font-bold">الكود ده مش شغال</h1>
        <p className="mt-2 text-muted">ممكن يكون الـ QR قديم أو اتغيّر. اطلب من الكاشير الكود الجديد.</p>
      </div>
    </main>
  );
}

function LandingSkeleton() {
  return (
    <div className="min-h-dvh animate-pulse">
      <div className="h-64 bg-surface-muted" />
      <div className="mx-auto -mt-16 max-w-md px-6">
        <div className="aspect-[1.6/1] rounded-xl bg-border" />
      </div>
    </div>
  );
}
