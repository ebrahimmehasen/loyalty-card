import "server-only";
import { getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

// في التطوير بنستخدم الـ Emulator تلقائياً، إلا لو FIREBASE_USE_PROD=true
if (process.env.NODE_ENV !== "production" && !process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_USE_PROD !== "true") {
  process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
}

const app = getApps()[0] ?? initializeApp({ projectId: process.env.GCLOUD_PROJECT ?? process.env.FIREBASE_PROJECT_ID ?? "demo-loyalty" });

export const adminDb = getFirestore(app);
