import path from "node:path";
import type { NextConfig } from "next";

/**
 * Firebase App Hosting بيدّي إعدادات تطبيق الويب في FIREBASE_WEBAPP_CONFIG وقت الـ build،
 * فبنحوّلها لـ NEXT_PUBLIC_FIREBASE_* (اللي المتصفح بيقراها) من غير ما حد ينسخها بإيده.
 * لو القيم متحطوطة في .env.local أو apphosting.yaml، هي اللي بتكسب.
 */
function firebaseWebEnv(): Record<string, string> {
  let web: Record<string, string> = {};
  try {
    web = JSON.parse(process.env.FIREBASE_WEBAPP_CONFIG ?? "{}");
  } catch {}
  const pick = {
    NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? web.apiKey,
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? web.authDomain,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? web.projectId,
    NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? web.appId,
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? web.storageBucket,
  };
  return Object.fromEntries(Object.entries(pick).filter((e): e is [string, string] => typeof e[1] === "string" && e[1] !== ""));
}

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  env: firebaseWebEnv(),
  outputFileTracingRoot: path.join(import.meta.dirname, "../.."),
  // الـ API بيستورد منطق functions/src، فالـ root لازم يبقى الريبو كله
  turbopack: {
    root: path.join(import.meta.dirname, "../.."),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
