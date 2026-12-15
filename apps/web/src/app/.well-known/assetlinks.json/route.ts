// Android App Links: بيخلّي روابط /s/* تفتح التطبيق على طول.
// ANDROID_SHA256_CERT_FINGERPRINTS: بصمات شهادة التوقيع مفصولة بفاصلة
export function GET() {
  const fingerprints = (process.env.ANDROID_SHA256_CERT_FINGERPRINTS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return Response.json([
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: process.env.ANDROID_PACKAGE ?? "com.loyaltycard.loyalty_card",
        sha256_cert_fingerprints: fingerprints,
      },
    },
  ]);
}
