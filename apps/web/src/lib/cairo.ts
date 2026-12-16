/**
 * التاريخ بتوقيت القاهرة في المتصفح.
 * نفس cairoDate وcairoDayStart في functions/src/lib/time.ts — لازم يفضلوا متطابقين.
 */
export const CAIRO_TZ = "Africa/Cairo";
export const DAY_MS = 24 * 60 * 60 * 1000;

/** "YYYY-MM-DD" بتوقيت القاهرة */
export function cairoDate(at: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: CAIRO_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}

/** 00:00 القاهرة لليوم اللي فيه at */
export function cairoDayStart(at: Date = new Date()): Date {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CAIRO_TZ,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const sinceMidnight = ((n("hour") * 60 + n("minute")) * 60 + n("second")) * 1000 + at.getMilliseconds();
  return new Date(at.getTime() - sinceMidnight);
}

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("ar-EG", { timeZone: CAIRO_TZ, ...opts });
export const formatTime = (d: Date) => fmt({ hour: "numeric", minute: "2-digit" }).format(d);
export const formatDay = (d: Date) => fmt({ weekday: "short", day: "numeric", month: "short" }).format(d);
export const formatDate = (d: Date) => fmt({ day: "numeric", month: "short", year: "numeric" }).format(d);
export const formatWeekday = (d: Date) => fmt({ weekday: "short" }).format(d);

/** "من 5 دقايق" / "امبارح" / تاريخ */
export function relativeTime(d: Date, now: Date = new Date()): string {
  const mins = Math.round((now.getTime() - d.getTime()) / 60000);
  if (mins < 1) return "دلوقتي";
  if (mins < 60) return `من ${mins} دقيقة`;
  const today = cairoDayStart(now).getTime();
  if (d.getTime() >= today) return `النهارده ${formatTime(d)}`;
  if (d.getTime() >= today - DAY_MS) return `امبارح ${formatTime(d)}`;
  const days = Math.floor((today - d.getTime()) / DAY_MS) + 1;
  if (days < 7) return `من ${days} أيام`;
  return formatDate(d);
}

export const formatEgp = (n: number) =>
  `${new Intl.NumberFormat("ar-EG", { maximumFractionDigits: 2 }).format(n)} ج.م`;
