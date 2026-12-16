import type { CSSProperties } from "react";
import { readableTextOn } from "./color";

export type StampIcon = "cup" | "donut" | "star" | "custom";

/** ثيم البراند زي ما هيتخزن في brands/{brandId}.theme */
export interface BrandTheme {
  primaryColor: string;
  accentColor: string;
  /** لون (#hex) أو رابط صورة */
  cardBackground: string;
  stampIcon: StampIcon;
  /** صورة الختم لما stampIcon = "custom" */
  stampIconUrl?: string;
  logoUrl?: string;
}

export const DEFAULT_BRAND_THEME: BrandTheme = {
  primaryColor: "#6B4226",
  accentColor: "#E8A33D",
  cardBackground: "#6B4226",
  stampIcon: "cup",
};

const isHex = (v: string) => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v);

/**
 * يحوّل ثيم البراند لـ CSS variables بتغطّي الافتراضي.
 * ألوان النص (on-*) بتتحسب أوتوماتيك عشان التباين يفضل مقروء.
 */
export function brandThemeToCssVars(theme: BrandTheme): CSSProperties {
  const cardIsColor = isHex(theme.cardBackground);
  const cardColor = cardIsColor ? theme.cardBackground : theme.primaryColor;
  return {
    "--primary": theme.primaryColor,
    "--on-primary": readableTextOn(theme.primaryColor),
    "--accent": theme.accentColor,
    "--on-accent": readableTextOn(theme.accentColor),
    "--card-bg": cardIsColor ? theme.cardBackground : `url(${theme.cardBackground}) center/cover`,
    "--on-card": readableTextOn(cardColor),
  } as CSSProperties;
}
