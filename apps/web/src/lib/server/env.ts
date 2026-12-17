import "server-only";

// في التطوير بنستخدم الـ Emulators تلقائياً، إلا لو FIREBASE_USE_PROD=true
export const useEmulators = process.env.NODE_ENV !== "production" && process.env.FIREBASE_USE_PROD !== "true";
if (useEmulators) {
  process.env.FIRESTORE_EMULATOR_HOST ??= "127.0.0.1:8080";
  process.env.FIREBASE_AUTH_EMULATOR_HOST ??= "127.0.0.1:9099";
  process.env.FIREBASE_STORAGE_EMULATOR_HOST ??= "127.0.0.1:9199";
}

export const projectId = useEmulators
  ? "demo-loyalty"
  : (process.env.FIREBASE_PROJECT_ID ?? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? process.env.GCLOUD_PROJECT ?? "demo-loyalty");

/** JSON بتاع الـ Service account: متخزّن في Vercel (Encrypted) بس، عمره ما يتكتب في الريبو */
export const serviceAccountJson = useEmulators ? undefined : process.env.FIREBASE_SERVICE_ACCOUNT;
