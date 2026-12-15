// iOS Universal Links: بيخلّي روابط /s/* تفتح التطبيق على طول.
export function GET() {
  const appId = `${process.env.APPLE_TEAM_ID ?? "TEAMID"}.${process.env.IOS_BUNDLE_ID ?? "com.loyaltycard.loyaltyCard"}`;
  return Response.json({
    applinks: {
      details: [{ appIDs: [appId], components: [{ "/": "/s/*", comment: "QR الفروع" }] }],
    },
  });
}
