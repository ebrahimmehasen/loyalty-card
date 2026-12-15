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
