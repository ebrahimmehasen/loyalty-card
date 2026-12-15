/**
 * أدوات الألوان والتباين (WCAG 2.1).
 * نفس المنطق موجود في Flutter: apps/mobile/lib/theme/color_utils.dart
 */

export const LIGHT_TEXT = "#FFFFFF";
export const DARK_TEXT = "#1F1A17";

/** يحوّل #RGB أو #RRGGBB لـ [r, g, b] من 0 لـ 255. */
export function parseHex(color: string): [number, number, number] {
  let hex = color.trim().replace(/^#/, "");
  if (hex.length === 3) hex = hex.split("").map((c) => c + c).join("");
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) throw new Error(`Invalid hex color: ${color}`);
  const n = parseInt(hex, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Relative luminance حسب WCAG. */
export function luminance(color: string): number {
  const [r, g, b] = parseHex(color).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** نسبة التباين بين لونين (من 1 لـ 21). */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * يرجّع لون النص الأنسب (أبيض أو أسود) فوق خلفية معيّنة،
 * حسب أعلى نسبة تباين.
 */
export function readableTextOn(color: string): string {
  return contrastRatio(color, LIGHT_TEXT) >= contrastRatio(color, DARK_TEXT) ? LIGHT_TEXT : DARK_TEXT;
}

/** هل التباين مقبول للنص العادي (AA = 4.5)؟ */
export function isReadable(fg: string, bg: string, min = 4.5): boolean {
  return contrastRatio(fg, bg) >= min;
}
