/**
 * نفس منطق الـ Cloud Functions، بس عشان يشتغل من API الموقع (apps/web/src/app/api) على Vercel
 * من غير Blaze. الموقع بيستورد الملف ده بس: كل حاجة هنا بتستخدم نفس نسخة firebase-admin
 * اللي الـ callables بتستخدمها، فـ initServer لازم يتنادى منه قبل أي callable.
 */
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

import { adminAddManager, adminCreateBranch, adminCreateBrand, adminRecordPayment, adminSetBrandOwner } from "./admin/admin.js";
import { checkSubscriptionsLogic } from "./admin/subscriptions.js";
import { deleteAccount } from "./account/deleteAccount.js";
import { campaignOpened, dispatchScheduledLogic, sendCampaign } from "./campaign/sendCampaign.js";
import { fcmSender } from "./lib/push.js";
import { onNearBranch } from "./nearby/onNearBranch.js";
import { createOrder } from "./order/createOrder.js";
import { updateOrderStatus } from "./order/updateOrderStatus.js";
import { createRedeemCode, redeemReward } from "./reward/redeem.js";
import { stampCard } from "./stamp/stampCard.js";

export interface ServerConfig {
  projectId: string;
  /** JSON بتاع Service account (على Vercel). على الـ Emulator مش محتاجينه */
  serviceAccountJson?: string;
}

export function initServer({ projectId, serviceAccountJson }: ServerConfig) {
  if (getApps().length) return;
  initializeApp({
    projectId,
    storageBucket: `${projectId}.firebasestorage.app`,
    ...(serviceAccountJson ? { credential: cert(JSON.parse(serviceAccountJson)) } : {}),
  });
}

/** ID token بتاع Firebase Auth (اللي الـ SDK بيبعته في Authorization) ← uid والـ claims */
export const verifyIdToken = (token: string) => getAuth().verifyIdToken(token);

/** كل الـ callables اللي التطبيق واللوحة بينادوها، بنفس الأسماء */
export const callables = {
  stampCard,
  createRedeemCode,
  redeemReward,
  createOrder,
  updateOrderStatus,
  onNearBranch,
  deleteAccount,
  sendCampaign,
  campaignOpened,
  adminCreateBrand,
  adminSetBrandOwner,
  adminCreateBranch,
  adminAddManager,
  adminRecordPayment,
};
export type CallableName = keyof typeof callables;

/** المهام المجدولة (GitHub Actions بينادي /api/cron/<name>) */
export const cronJobs = {
  "dispatch-campaigns": async () => ({ dispatched: await dispatchScheduledLogic(getFirestore(), fcmSender) }),
  subscriptions: async () => checkSubscriptionsLogic(getFirestore()),
};
export type CronJobName = keyof typeof cronJobs;
