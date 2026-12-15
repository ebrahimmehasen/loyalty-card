/**
 * Cloud Functions — نقطة الدخول.
 * كل منطق النقط والمكافآت والفلوس هيتكتب هنا (من برومبت 4 وطالع).
 */
import { setGlobalOptions } from "firebase-functions/v2";
import { onRequest } from "firebase-functions/v2/https";

setGlobalOptions({ region: "europe-west1", maxInstances: 10 });

/** Health check مؤقت عشان نتأكد إن الـ deploy شغال. */
export const ping = onRequest((_req, res) => {
  res.json({ ok: true, service: "loyalty-card" });
});
