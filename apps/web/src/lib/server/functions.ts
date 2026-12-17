import "server-only";

import { projectId, serviceAccountJson } from "./env";
// منطق الـ Cloud Functions نفسه من غير نسخ: functions/src بعد الـ build (prebuild بيعمله).
// التستات بتاعته في functions/test.
import { callables, cronJobs, initServer, verifyIdToken } from "../../../../../functions/lib/server.js";

initServer({ projectId, serviceAccountJson });

export { callables, cronJobs, verifyIdToken };
