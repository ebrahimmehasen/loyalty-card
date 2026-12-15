export const CAIRO_TZ = "Africa/Cairo";

/** تاريخ اليوم بتوقيت القاهرة: "YYYY-MM-DD" */
export function cairoDate(at: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: CAIRO_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(at);
}

const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
type Day = (typeof WEEKDAYS)[number];
type Hours = Partial<Record<Day, { open: string; close: string } | null>>;

/** اليوم والساعة بتوقيت القاهرة: { day: "sat", minutes: 9*60+30 } */
export function cairoClock(at: Date = new Date()): { day: Day; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CAIRO_TZ,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const day = get("weekday").toLowerCase().slice(0, 3) as Day;
  return { day, minutes: Number(get("hour")) * 60 + Number(get("minute")) };
}

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/**
 * الفرع فاتح دلوقتي؟ (بتوقيت القاهرة)
 * - مفيش مواعيد خالص = فاتح (منقفلش الطلبات على فرع لسه مكتبش مواعيده)
 * - يوم null أو مش موجود = مقفول اليوم ده
 * - close قبل open = بيعدّي نص الليل (مثلاً 18:00 → 02:00)
 */
export function isOpenAt(hours: Hours | undefined, at: Date = new Date()): boolean {
  if (!hours || Object.keys(hours).length === 0) return true;
  const { day, minutes } = cairoClock(at);
  const today = hours[day];
  if (today) {
    const o = toMin(today.open);
    const c = toMin(today.close);
    if (c > o ? minutes >= o && minutes < c : minutes >= o) return true;
  }
  // فترة امبارح اللي عدّت نص الليل
  const yesterday = hours[WEEKDAYS[(WEEKDAYS.indexOf(day) + 6) % 7]];
  if (yesterday) {
    const o = toMin(yesterday.open);
    const c = toMin(yesterday.close);
    if (c <= o && minutes < c) return true;
  }
  return false;
}

/** بداية اليوم الحالي بتوقيت القاهرة (00:00 القاهرة) كـ Date */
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
