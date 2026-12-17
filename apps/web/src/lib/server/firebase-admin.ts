import "server-only";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

import { projectId, serviceAccountJson } from "./env";

const app =
  getApps()[0] ??
  initializeApp({ projectId, ...(serviceAccountJson ? { credential: cert(JSON.parse(serviceAccountJson)) } : {}) });

export const adminDb = getFirestore(app);
