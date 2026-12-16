import type { BrandTheme, StampIcon } from "@/lib/brand-theme";
import { cn } from "@/lib/cn";

const ICONS: Record<StampIcon, string> = { cup: "☕", donut: "🍩", star: "★", custom: "●" };

/** الختم: صورة البراند لو "custom"، غير كده أيقونة */
function Glyph({ theme }: { theme: BrandTheme }) {
  if (theme.stampIcon === "custom" && theme.stampIconUrl) {
    // eslint-disable-next-line @next/next/no-img-element -- أيقونة الختم من Storage
    return <img src={theme.stampIconUrl} alt="" className="size-3/5 object-contain" />;
  }
  return <>{ICONS[theme.stampIcon]}</>;
}

/** شكل مبدئي لكارت الأختام (للمعاينة في صفحة التصميم). */
export function StampCardPreview({
  theme,
  brandName,
  customerName,
  stamps,
  required,
  rewardTitle,
}: {
  theme: BrandTheme;
  brandName: string;
  customerName: string;
  stamps: number;
  required: number;
  rewardTitle: string;
}) {
  const left = Math.max(required - stamps, 0);
  return (
    <div className="bg-card-brand relative aspect-[1.6/1] w-full max-w-md overflow-hidden rounded-xl p-6 shadow-soft-lg">
      {/* لمعة خفيفة زي الكارت الحقيقي */}
      <div aria-hidden className="pointer-events-none absolute -top-1/2 -left-1/4 h-full w-3/4 rotate-12 rounded-full bg-white/10 blur-2xl" />
      <div className="relative flex h-full flex-col justify-between">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="grid size-11 place-items-center overflow-hidden rounded-full bg-accent text-xl text-on-accent shadow-soft-sm">
              {theme.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- لوجو البراند
                <img src={theme.logoUrl} alt="" className="size-full object-cover" />
              ) : (
                <Glyph theme={theme} />
              )}
            </div>
            <div>
              <p className="text-lg font-bold leading-tight">{brandName}</p>
              <p className="text-sm opacity-80">{customerName}</p>
            </div>
          </div>
          <span className="rounded-full bg-black/15 px-3 py-1 text-xs font-semibold backdrop-blur">
            {stamps}/{required}
          </span>
        </div>

        <div className="grid grid-cols-5 justify-items-center gap-2" aria-label={`${stamps} من ${required} أختام`}>
          {Array.from({ length: required }, (_, i) => {
            const filled = i < stamps;
            return (
              <div
                key={i}
                className={cn(
                  "grid size-9 place-items-center rounded-full text-base transition-colors sm:size-11 sm:text-lg",
                  filled ? "bg-accent text-on-accent shadow-soft-sm" : "border-2 border-dashed border-current opacity-40"
                )}
              >
                {filled ? <Glyph theme={theme} /> : ""}
              </div>
            );
          })}
        </div>

        <p className="text-sm font-medium">
          {left === 0 ? `🎉 المكافأة جاهزة: ${rewardTitle}` : `فاضلك ${left} على ${rewardTitle}`}
        </p>
      </div>
    </div>
  );
}
