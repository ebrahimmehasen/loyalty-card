"use client";

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore, type Firestore } from "firebase/firestore";
import { connectFunctionsEmulator, getFunctions, httpsCallableFromURL, type Functions } from "firebase/functions";
import { connectStorageEmulator, getStorage, type FirebaseStorage } from "firebase/storage";

/**
 * Firebase في المتصفح (لوحة الفرع/البراند). الصلاحيات كلها في firestore.rules.
 * التطوير (next dev) ← Emulator. الـ production build ← المشروع الحقيقي (قيم NEXT_PUBLIC_FIREBASE_*).
 * NEXT_PUBLIC_USE_EMULATORS=true/false بيغيّر الافتراضي ده.
 */
const emulatorFlag = process.env.NEXT_PUBLIC_USE_EMULATORS;
const useEmulators = emulatorFlag ? emulatorFlag !== "false" : process.env.NODE_ENV !== "production";

const config = useEmulators
  ? { apiKey: "demo-key", authDomain: "demo-loyalty.firebaseapp.com", projectId: "demo-loyalty", storageBucket: "demo-loyalty.appspot.com" }
  : {
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
      storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    };

let cached: { app: FirebaseApp; auth: Auth; db: Firestore; storage: FirebaseStorage; functions: Functions } | null = null;

export function firebaseClient() {
  if (cached) return cached;
  const fresh = getApps().length === 0;
  const app = fresh ? initializeApp(config) : getApp();
  const auth = getAuth(app);
  const db = getFirestore(app);
  const storage = getStorage(app);
  // نفس region الـ Functions (europe-west1)
  const functions = getFunctions(app, "europe-west1");
  if (fresh && useEmulators) {
    const host = process.env.NEXT_PUBLIC_EMULATOR_HOST ?? "127.0.0.1";
    connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(db, host, 8080);
    connectStorageEmulator(storage, host, 9199);
    connectFunctionsEmulator(functions, host, 5001);
  }
  cached = { app, auth, db, storage, functions };
  return cached;
}

/**
 * بينادي منطق السيرفر من API الموقع نفسه (/api/fn/<name>) بنفس بروتوكول Firebase callable.
 * الأخطاء بنفس شكل httpsCallable: err.code ("functions/not-found") وerr.details.code.
 */
export async function callFn<I, O>(name: string, data: I): Promise<O> {
  const fn = httpsCallableFromURL<I, O>(firebaseClient().functions, `${window.location.origin}/api/fn/${name}`);
  return (await fn(data)).data;
}
