/** إعدادات عامة (بتتقري في السيرفر والمتصفح) */
export const siteConfig = {
  /** الدومين اللي عليه روابط الـ QR: https://{domain}/s/{qrToken} */
  appDomain: process.env.NEXT_PUBLIC_APP_DOMAIN ?? "localhost:3000",
  playStoreUrl: process.env.NEXT_PUBLIC_PLAY_STORE_URL ?? "https://play.google.com/store/apps/details?id=com.loyaltycard.loyalty_card",
  appStoreUrl: process.env.NEXT_PUBLIC_APP_STORE_URL ?? "https://apps.apple.com/",
  /** اسم الجهة اللي بتشغّل المنصة (بيظهر في سياسة الخصوصية) */
  operatorName: process.env.NEXT_PUBLIC_OPERATOR_NAME || "Loyalty Card",
  /** إيميل الدعم وطلبات الخصوصية ومسح الحساب */
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@example.com",
};

export function scanUrl(qrToken: string): string {
  const proto = siteConfig.appDomain.startsWith("localhost") ? "http" : "https";
  return `${proto}://${siteConfig.appDomain}/s/${encodeURIComponent(qrToken)}`;
}
