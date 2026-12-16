/**
 * Cloud Functions — نقطة الدخول.
 * كل منطق النقط والمكافآت والفلوس هنا. الـ clients ممنوع يكتبوا النقط.
 */
import { initializeApp } from "firebase-admin/app";
import { setGlobalOptions } from "firebase-functions/v2";
import { onRequest } from "firebase-functions/v2/https";

initializeApp();
setGlobalOptions({ region: "europe-west1", maxInstances: 10 });

export { stampCard } from "./stamp/stampCard.js";
export { createRedeemCode, redeemReward } from "./reward/redeem.js";
export { createOrder } from "./order/createOrder.js";
export { onOrderUpdated } from "./order/onOrderUpdated.js";
export { onNearBranch } from "./nearby/onNearBranch.js";
export { deleteAccount } from "./account/deleteAccount.js";
export { onCampaignCreated, dispatchScheduledCampaigns, campaignOpened } from "./campaign/sendCampaign.js";
export {
  adminCreateBrand,
  adminSetBrandOwner,
  adminCreateBranch,
  adminAddManager,
  adminRecordPayment,
} from "./admin/admin.js";
export { subscriptionsDaily } from "./admin/subscriptions.js";

/** Health check */
export const ping = onRequest((_req, res) => {
  res.json({ ok: true, service: "loyalty-card" });
});
