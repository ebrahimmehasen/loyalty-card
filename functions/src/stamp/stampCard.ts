import { getFirestore, FieldValue, GeoPoint, Timestamp, type Firestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { logger } from "firebase-functions/v2";

import { distanceMeters, isValidLatLng } from "../lib/geo.js";
import { cairoDate } from "../lib/time.js";
import { cardId as makeCardId, type Branch, type BranchPrivate, type Brand, type Card, type UserProfile } from "../models.js";

/** هامش زيادة على نطاق الفرع عشان دقة الـ GPS جوه المباني */
export const DISTANCE_TOLERANCE_M = 50;

/** أكواد الأخطاء اللي التطبيق بيعرض لكل واحد شاشة */
export type StampErrorCode =
  | "UNAUTHENTICATED"
  | "INVALID_INPUT"
  | "INVALID_QR"
  | "PROFILE_REQUIRED"
  | "BRANCH_INACTIVE"
  | "TOO_FAR"
  | "ALREADY_TODAY";

export class StampError extends Error {
  constructor(public readonly code: StampErrorCode, public readonly details?: Record<string, unknown>) {
    super(code);
  }
}

export interface StampInput {
  qrToken: string;
  lat: number;
  lng: number;
}

export interface StampResult {
  cardId: string;
  brandId: string;
  brandName: string;
  branchId: string;
  branchName: string;
  stamps: number;
  stampsRequired: number;
  rewardTitle: string;
  rewardUnlocked: boolean;
  isNewCard: boolean;
  /** ثيم البراند عشان التطبيق يرسم الكارت بألوانه في شاشة النجاح */
  theme: Brand["theme"];
}

/** الاشتراك شغال لو النهارده قبل endDate + فترة السماح. */
export function isSubscriptionActive(sub: BranchPrivate["subscription"] | undefined, now: Date): boolean {
  if (!sub?.endDate) return false;
  const graceMs = (sub.graceDays ?? 0) * 24 * 60 * 60 * 1000;
  return now.getTime() <= sub.endDate.toMillis() + graceMs;
}

export function parseInput(data: unknown): StampInput {
  const d = (data ?? {}) as Record<string, unknown>;
  const qrToken = typeof d.qrToken === "string" ? d.qrToken.trim() : "";
  if (!qrToken || qrToken.length > 128 || !/^[A-Za-z0-9_-]+$/.test(qrToken)) throw new StampError("INVALID_QR");
  if (!isValidLatLng(d.lat, d.lng)) throw new StampError("INVALID_INPUT");
  return { qrToken, lat: d.lat as number, lng: d.lng as number };
}

/**
 * منطق تعليم الكارت. منفصل عن الـ callable عشان يتجرّب على الـ Emulator.
 * كل الكتابة جوه Transaction عشان محدش يعلّم مرتين في نفس اللحظة.
 */
export async function stampCardLogic(db: Firestore, uid: string, input: StampInput, now = new Date()): Promise<StampResult> {
  // 1) الفرع من الـ qrToken
  const privSnap = await db.collection("branchPrivate").where("qrToken", "==", input.qrToken).limit(1).get();
  if (privSnap.empty) throw new StampError("INVALID_QR");
  const privDoc = privSnap.docs[0];
  const branchId = privDoc.id;
  const priv = privDoc.data() as BranchPrivate;

  const branchSnap = await db.doc(`branches/${branchId}`).get();
  if (!branchSnap.exists) throw new StampError("INVALID_QR");
  const branch = branchSnap.data() as Branch;

  // 2) الفرع شغال واشتراكه ساري
  if (!branch.isActive || !isSubscriptionActive(priv.subscription, now)) {
    throw new StampError("BRANCH_INACTIVE", { branchName: branch.name });
  }

  // 3) العميل جوه نطاق الفرع
  const distance = distanceMeters(input.lat, input.lng, branch.location.latitude, branch.location.longitude);
  const allowed = (branch.radiusMeters ?? 300) + DISTANCE_TOLERANCE_M;
  if (distance > allowed) {
    throw new StampError("TOO_FAR", { distanceMeters: Math.round(distance), allowedMeters: allowed, branchName: branch.name });
  }

  const [brandSnap, userSnap] = await Promise.all([
    db.doc(`brands/${branch.brandId}`).get(),
    db.doc(`users/${uid}`).get(),
  ]);
  if (!brandSnap.exists) throw new StampError("INVALID_QR");
  if (!userSnap.exists) throw new StampError("PROFILE_REQUIRED");
  const brand = brandSnap.data() as Brand;
  const user = userSnap.data() as UserProfile;

  const today = cairoDate(now);
  const cardRef = db.doc(`cards/${makeCardId(branch.brandId, uid)}`);
  const eventRef = db.collection("stampEvents").doc();
  const nowTs = Timestamp.fromDate(now);

  return db.runTransaction(async (tx) => {
    const cardSnap = await tx.get(cardRef);
    const card = cardSnap.exists ? (cardSnap.data() as Card) : null;

    // 4) علامة واحدة في اليوم لكل عميل في البراند (بتوقيت القاهرة)
    if (card?.lastScanDate === today) {
      throw new StampError("ALREADY_TODAY", { brandName: brand.name });
    }

    const stamps = (card?.stamps ?? 0) + 1;
    const profileFields = {
      customerName: user.name,
      ...(user.phone ? { customerPhone: user.phone } : {}),
      ...(user.photoUrl ? { customerPhotoUrl: user.photoUrl } : {}),
    };

    if (card) {
      tx.update(cardRef, {
        ...profileFields,
        stamps: FieldValue.increment(1),
        totalStampsEver: FieldValue.increment(1),
        lastStampAt: nowTs,
        lastScanDate: today,
        lastVisitBranchId: branchId,
      });
    } else {
      // أول مرة في البراند
      const newCard: Card = {
        brandId: branch.brandId,
        uid,
        ...profileFields,
        stamps: 1,
        totalStampsEver: 1,
        rewardsRedeemed: 0,
        lastStampAt: nowTs,
        lastScanDate: today,
        lastVisitBranchId: branchId,
        joinedAt: nowTs,
        joinedBranchId: branchId,
      };
      tx.set(cardRef, newCard);
    }

    tx.set(eventRef, {
      cardId: cardRef.id,
      brandId: branch.brandId,
      uid,
      branchId,
      branchName: branch.name,
      type: "scan",
      points: 1,
      location: new GeoPoint(input.lat, input.lng),
      createdAt: nowTs,
    });

    const stampsRequired = brand.reward?.stampsRequired ?? 10;
    return {
      cardId: cardRef.id,
      brandId: branch.brandId,
      brandName: brand.name,
      branchId,
      branchName: branch.name,
      stamps,
      stampsRequired,
      rewardTitle: brand.reward?.rewardTitle ?? "",
      rewardUnlocked: stamps >= stampsRequired,
      isNewCard: !card,
      theme: brand.theme,
    };
  });
}

const httpsCodeFor: Record<StampErrorCode, ConstructorParameters<typeof HttpsError>[0]> = {
  UNAUTHENTICATED: "unauthenticated",
  INVALID_INPUT: "invalid-argument",
  INVALID_QR: "not-found",
  PROFILE_REQUIRED: "failed-precondition",
  BRANCH_INACTIVE: "failed-precondition",
  TOO_FAR: "out-of-range",
  ALREADY_TODAY: "already-exists",
};

/** Callable: stampCard({ qrToken, lat, lng }). الخطأ بيرجع في details.code */
export const stampCard = onCall({ enforceAppCheck: false }, async (request): Promise<StampResult> => {
  try {
    if (!request.auth) throw new StampError("UNAUTHENTICATED");
    const input = parseInput(request.data);
    return await stampCardLogic(getFirestore(), request.auth.uid, input);
  } catch (e) {
    if (e instanceof StampError) {
      throw new HttpsError(httpsCodeFor[e.code], e.code, { code: e.code, ...e.details });
    }
    logger.error("stampCard failed", e);
    throw new HttpsError("internal", "INTERNAL", { code: "INTERNAL" });
  }
});
