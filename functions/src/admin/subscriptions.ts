import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp, type Firestore } from "firebase-admin/firestore";
import { logger } from "firebase-functions/v2";
import { onSchedule } from "firebase-functions/v2/scheduler";

import { CAIRO_TZ, cairoDate } from "../lib/time.js";
import type { AdminAlert, Brand, Branch, BranchPrivate, UserProfile } from "../models.js";

/**
 * فحص الاشتراكات اليومي (برومبت 9) — Cloud Scheduler الساعة 9 الصبح بتوقيت القاهرة.
 * - فاضل 7 أو 3 أو يوم واحد: تنبيه في لوحة الأدمن + إيميل لصاحب البراند.
 * - خلص وعدّت فترة السماح: الفرع بيتقفل (isActive=false) فالـ Scan والطلب بيرجّعوا BRANCH_INACTIVE.
 * دفع الاشتراك (adminRecordPayment) بيمد endDate، فالتنبيهات بتقف لوحدها.
 *
 * الإيميل بيتكتب في collection `mail` بشكل إضافة Firebase "Trigger Email"
 * (لازم تتسطّب على المشروع الحقيقي — docs/firebase-setup.md).
 */

export const REMINDER_DAYS = [7, 3, 1] as const;
const DAY_MS = 24 * 60 * 60 * 1000;

/** فرق الأيام بين تاريخين بتوقيت القاهرة (endDate - now) */
export function cairoDaysBetween(now: Date, end: Date): number {
  const a = Date.parse(`${cairoDate(now)}T00:00:00Z`);
  const b = Date.parse(`${cairoDate(end)}T00:00:00Z`);
  return Math.round((b - a) / DAY_MS);
}

export type SubscriptionState = "active" | "expiring" | "grace" | "expired";

/** نفس المنطق في apps/web/src/lib/subscription.ts (عشان حالة الفرع في الجدول) */
export function subscriptionState(sub: BranchPrivate["subscription"] | undefined, now: Date): SubscriptionState {
  if (!sub?.endDate) return "expired";
  const end = sub.endDate.toDate();
  if (now <= end) return cairoDaysBetween(now, end) <= 7 ? "expiring" : "active";
  return now.getTime() <= end.getTime() + (sub.graceDays ?? 0) * DAY_MS ? "grace" : "expired";
}

export type EmailLookup = (uid: string) => Promise<string | undefined>;

async function defaultEmail(db: Firestore, uid: string): Promise<string | undefined> {
  const u = (await db.doc(`users/${uid}`).get()).data() as UserProfile | undefined;
  if (u?.email) return u.email;
  try {
    return (await getAuth().getUser(uid)).email;
  } catch {
    return undefined;
  }
}

function fmt(d: Date) {
  return new Intl.DateTimeFormat("ar-EG", { timeZone: CAIRO_TZ, day: "numeric", month: "long", year: "numeric" }).format(d);
}

/** create بيفشل لو المستند موجود: كده كل تنبيه بيتبعت مرة واحدة حتى لو الـ Scheduler اتكرر */
async function createOnce(db: Firestore, path: string, data: object): Promise<boolean> {
  try {
    await db.doc(path).create(data);
    return true;
  } catch (e) {
    if ((e as { code?: number }).code === 6) return false; // ALREADY_EXISTS
    throw e;
  }
}

export interface CheckSummary {
  reminders: number;
  suspended: number;
  emails: number;
}

export async function checkSubscriptionsLogic(db: Firestore, now = new Date(), emailOf?: EmailLookup): Promise<CheckSummary> {
  const lookup = emailOf ?? ((uid: string) => defaultEmail(db, uid));
  const summary: CheckSummary = { reminders: 0, suspended: 0, emails: 0 };
  const privs = await db.collection("branchPrivate").get();
  const brandCache = new Map<string, Brand | undefined>();
  const brandOf = async (id: string) => {
    if (!brandCache.has(id)) brandCache.set(id, (await db.doc(`brands/${id}`).get()).data() as Brand | undefined);
    return brandCache.get(id);
  };

  for (const p of privs.docs) {
    const priv = p.data() as BranchPrivate;
    const sub = priv.subscription;
    if (!sub?.endDate) continue;
    const end = sub.endDate.toDate();
    const endKey = cairoDate(end);
    const daysLeft = cairoDaysBetween(now, end);
    const branchRef = db.doc(`branches/${p.id}`);

    const notify = async (type: AdminAlert["type"], key: string, subject: string, text: string, extra: Partial<AdminAlert>) => {
      const [branchSnap, brand] = await Promise.all([branchRef.get(), brandOf(priv.brandId)]);
      const branch = branchSnap.data() as Branch | undefined;
      const alert: AdminAlert = {
        type,
        branchId: p.id,
        brandId: priv.brandId,
        branchName: branch?.name ?? p.id,
        brandName: brand?.name ?? priv.brandId,
        endDate: sub.endDate,
        resolved: false,
        createdAt: Timestamp.fromDate(now),
        ...extra,
      };
      if (!(await createOnce(db, `adminAlerts/${key}`, alert))) return false;
      const to = brand?.ownerId ? await lookup(brand.ownerId) : undefined;
      if (to) {
        const body = text.replace("{brand}", alert.brandName).replace("{branch}", alert.branchName);
        await createOnce(db, `mail/${key}`, {
          to,
          message: { subject: subject.replace("{branch}", alert.branchName), text: body, html: `<p dir="rtl">${body}</p>` },
          createdAt: Timestamp.fromDate(now),
        });
        summary.emails++;
      }
      return true;
    };

    if (now <= end) {
      if ((REMINDER_DAYS as readonly number[]).includes(daysLeft)) {
        const left = daysLeft === 1 ? "بكرة" : `بعد ${daysLeft} أيام`;
        const sent = await notify(
          "expiring",
          `expiring_${p.id}_${endKey}_${daysLeft}`,
          "اشتراك فرع {branch} بيخلص قريب",
          `اشتراك {brand} — فرع {branch} بيخلص ${left} (${fmt(end)}). جدّد الاشتراك عشان العملاء يفضلوا يعلّموا كروتهم ويطلبوا من التطبيق.`,
          { daysLeft },
        );
        if (sent) summary.reminders++;
      }
      continue;
    }

    // خلص: مبقاش مدفوع
    if (sub.paid) await p.ref.update({ "subscription.paid": false });
    const graceEnd = end.getTime() + (sub.graceDays ?? 0) * DAY_MS;
    if (now.getTime() <= graceEnd) continue;

    // عدّت فترة السماح → الفرع يتقفل (لو لسه شغال)
    const stopped = await db.runTransaction(async (tx) => {
      const snap = await tx.get(branchRef);
      if (!snap.exists || !(snap.data() as Branch).isActive) return false;
      tx.update(branchRef, { isActive: false, suspendedForSubscription: true });
      return true;
    });
    if (stopped) {
      summary.suspended++;
      await notify(
        "suspended",
        `suspended_${p.id}_${endKey}`,
        "فرع {branch} اتوقف",
        `اشتراك {brand} — فرع {branch} خلص يوم ${fmt(end)} وفترة السماح خلصت، فالفرع اتوقف مؤقتاً: العملاء مش هيقدروا يعلّموا الكارت أو يطلبوا. أول ما الاشتراك يتجدّد الفرع بيرجع يشتغل على طول.`,
        {},
      );
    }
  }
  logger.info("subscriptions checked", summary);
  return summary;
}

export const subscriptionsDaily = onSchedule({ schedule: "0 9 * * *", timeZone: CAIRO_TZ }, async () => {
  await checkSubscriptionsLogic(getFirestore());
});
