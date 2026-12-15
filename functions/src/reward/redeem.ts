import { randomBytes } from "node:crypto";
import { FieldValue, getFirestore, Timestamp, type Firestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { logger } from "firebase-functions/v2";

import type { AuthClaims, Branch, Brand, Card, RedeemCode } from "../models.js";

/** مدة صلاحية QR المكافأة */
export const REDEEM_CODE_TTL_MS = 2 * 60 * 1000;
/** محتوى الـ QR اللي الكاشير بيعمله Scan: LCR1:{code} */
export const REDEEM_QR_PREFIX = "LCR1:";

export type RedeemErrorCode =
  | "UNAUTHENTICATED"
  | "PERMISSION_DENIED"
  | "INVALID_INPUT"
  | "CARD_NOT_FOUND"
  | "NOT_ENOUGH_STAMPS"
  | "INVALID_CODE"
  | "CODE_EXPIRED"
  | "CODE_USED"
  | "WRONG_BRAND";

export class RedeemError extends Error {
  constructor(public readonly code: RedeemErrorCode, public readonly details?: Record<string, unknown>) {
    super(code);
  }
}

const CODE_RE = /^[A-Za-z0-9_-]{16,64}$/;

function newCode(): string {
  return randomBytes(16).toString("base64url"); // 128 bit، مستحيل يتخمّن في دقيقتين
}

// ---------------------------------------------------------------------------
// 1) العميل: اعمل QR مؤقت
// ---------------------------------------------------------------------------

export interface CreateRedeemCodeResult {
  code: string;
  qr: string;
  expiresAt: number; // ms
}

export async function createRedeemCodeLogic(
  db: Firestore,
  uid: string,
  data: unknown,
  now = new Date(),
): Promise<CreateRedeemCodeResult> {
  const cardId = typeof (data as { cardId?: unknown })?.cardId === "string" ? (data as { cardId: string }).cardId : "";
  if (!cardId || cardId.length > 200 || cardId.includes("/")) throw new RedeemError("INVALID_INPUT");

  const cardSnap = await db.doc(`cards/${cardId}`).get();
  // كارت حد تاني = مش موجود (منكشفش وجوده)
  if (!cardSnap.exists || (cardSnap.data() as Card).uid !== uid) throw new RedeemError("CARD_NOT_FOUND");
  const card = cardSnap.data() as Card;

  const brandSnap = await db.doc(`brands/${card.brandId}`).get();
  const required = (brandSnap.data() as Brand | undefined)?.reward?.stampsRequired ?? 10;
  if (card.stamps < required) {
    throw new RedeemError("NOT_ENOUGH_STAMPS", { stamps: card.stamps, stampsRequired: required });
  }

  const code = newCode();
  const expiresAt = new Date(now.getTime() + REDEEM_CODE_TTL_MS);
  const doc: RedeemCode = {
    cardId,
    brandId: card.brandId,
    uid,
    createdAt: Timestamp.fromDate(now),
    expiresAt: Timestamp.fromDate(expiresAt),
  };
  await db.doc(`redeemCodes/${code}`).create(doc);
  return { code, qr: REDEEM_QR_PREFIX + code, expiresAt: expiresAt.getTime() };
}

// ---------------------------------------------------------------------------
// 2) الكاشير (لوحة الفرع): اصرف المكافأة
// ---------------------------------------------------------------------------

export interface RedeemInput {
  /** الكود أو محتوى الـ QR كله (LCR1:...) */
  code: string;
  branchId: string;
}

export interface RedeemResult {
  cardId: string;
  customerName: string;
  customerPhotoUrl?: string;
  rewardTitle: string;
  stampsLeft: number;
  rewardsRedeemed: number;
}

export function parseRedeemInput(data: unknown): RedeemInput {
  const d = (data ?? {}) as Record<string, unknown>;
  let code = typeof d.code === "string" ? d.code.trim() : "";
  if (code.startsWith(REDEEM_QR_PREFIX)) code = code.slice(REDEEM_QR_PREFIX.length);
  const branchId = typeof d.branchId === "string" ? d.branchId.trim() : "";
  if (!CODE_RE.test(code)) throw new RedeemError("INVALID_CODE");
  if (!branchId || branchId.length > 128 || branchId.includes("/")) throw new RedeemError("INVALID_INPUT");
  return { code, branchId };
}

/** نفس منطق isSuper / isOwnerOf / isManagerOfBranch في firestore.rules */
export function canStaffBranch(claims: AuthClaims, branchId: string, branchBrandId: string): boolean {
  if (claims.role === "super_admin") return true;
  if (claims.role === "brand_owner") return (claims.brandIds ?? []).includes(branchBrandId);
  if (claims.role === "branch_manager") {
    return (claims.branchIds ?? []).includes(branchId) && (claims.brandIds ?? []).includes(branchBrandId);
  }
  return false;
}

export async function redeemRewardLogic(
  db: Firestore,
  staffUid: string,
  claims: AuthClaims,
  data: unknown,
  now = new Date(),
): Promise<RedeemResult> {
  const input = parseRedeemInput(data);

  const branchSnap = await db.doc(`branches/${input.branchId}`).get();
  if (!branchSnap.exists) throw new RedeemError("PERMISSION_DENIED");
  const branch = branchSnap.data() as Branch;
  if (!canStaffBranch(claims, input.branchId, branch.brandId)) throw new RedeemError("PERMISSION_DENIED");

  const codeRef = db.doc(`redeemCodes/${input.code}`);
  const nowTs = Timestamp.fromDate(now);

  return db.runTransaction(async (tx) => {
    const codeSnap = await tx.get(codeRef);
    if (!codeSnap.exists) throw new RedeemError("INVALID_CODE");
    const rc = codeSnap.data() as RedeemCode;
    if (rc.brandId !== branch.brandId) throw new RedeemError("WRONG_BRAND");
    if (rc.usedAt) throw new RedeemError("CODE_USED");
    if (rc.expiresAt.toMillis() < now.getTime()) throw new RedeemError("CODE_EXPIRED");

    const cardRef = db.doc(`cards/${rc.cardId}`);
    const brandRef = db.doc(`brands/${rc.brandId}`);
    const [cardSnap, brandSnap] = await Promise.all([tx.get(cardRef), tx.get(brandRef)]);
    if (!cardSnap.exists) throw new RedeemError("CARD_NOT_FOUND");
    const card = cardSnap.data() as Card;
    const brand = brandSnap.data() as Brand | undefined;
    const required = brand?.reward?.stampsRequired ?? 10;
    if (card.stamps < required) {
      throw new RedeemError("NOT_ENOUGH_STAMPS", { stamps: card.stamps, stampsRequired: required });
    }

    // بنخصم عدد المكافأة بس: لو العميل كان عنده أختام زيادة متضيعش عليه
    tx.update(cardRef, {
      stamps: FieldValue.increment(-required),
      rewardsRedeemed: FieldValue.increment(1),
      lastRedeemedAt: nowTs,
    });
    tx.update(codeRef, { usedAt: nowTs, usedBy: staffUid, usedBranchId: input.branchId });
    tx.set(db.collection("stampEvents").doc(), {
      cardId: rc.cardId,
      brandId: rc.brandId,
      uid: rc.uid,
      branchId: input.branchId,
      branchName: branch.name,
      type: "redeem",
      points: -required,
      redeemedBy: staffUid,
      createdAt: nowTs,
    });

    return {
      cardId: rc.cardId,
      customerName: card.customerName,
      ...(card.customerPhotoUrl ? { customerPhotoUrl: card.customerPhotoUrl } : {}),
      rewardTitle: brand?.reward?.rewardTitle ?? "",
      stampsLeft: card.stamps - required,
      rewardsRedeemed: (card.rewardsRedeemed ?? 0) + 1,
    };
  });
}

// ---------------------------------------------------------------------------
// Callables
// ---------------------------------------------------------------------------

const httpsCode: Record<RedeemErrorCode, ConstructorParameters<typeof HttpsError>[0]> = {
  UNAUTHENTICATED: "unauthenticated",
  PERMISSION_DENIED: "permission-denied",
  INVALID_INPUT: "invalid-argument",
  CARD_NOT_FOUND: "not-found",
  NOT_ENOUGH_STAMPS: "failed-precondition",
  INVALID_CODE: "not-found",
  CODE_EXPIRED: "deadline-exceeded",
  CODE_USED: "already-exists",
  WRONG_BRAND: "failed-precondition",
};

function toHttps(e: unknown): never {
  if (e instanceof RedeemError) throw new HttpsError(httpsCode[e.code], e.code, { code: e.code, ...e.details });
  logger.error("redeem failed", e);
  throw new HttpsError("internal", "INTERNAL", { code: "INTERNAL" });
}

export const createRedeemCode = onCall(async (request): Promise<CreateRedeemCodeResult> => {
  try {
    if (!request.auth) throw new RedeemError("UNAUTHENTICATED");
    return await createRedeemCodeLogic(getFirestore(), request.auth.uid, request.data);
  } catch (e) {
    return toHttps(e);
  }
});

export const redeemReward = onCall(async (request): Promise<RedeemResult> => {
  try {
    if (!request.auth) throw new RedeemError("UNAUTHENTICATED");
    return await redeemRewardLogic(getFirestore(), request.auth.uid, request.auth.token as AuthClaims, request.data);
  } catch (e) {
    return toHttps(e);
  }
});
