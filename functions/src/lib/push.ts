import { FieldValue, type Firestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { logger } from "firebase-functions/v2";

import type { UserProfile } from "../models.js";

export interface PushMessage {
  title: string;
  body: string;
  data: Record<string, string>;
  /** قناة Android (لازم تكون معمولة في MainActivity) */
  channel?: "orders" | "nearby" | "offers";
  /** صورة كبيرة في الإشعار (HTTPS) */
  imageUrl?: string;
}

/**
 * بيبعت لأجهزة العميل ويرجّع اللي مبقتش شغالة عشان تتمسح.
 * الأجهزة = Firebase Installation IDs (FID) محفوظة في users.fcmTokens.
 */
export type PushSender = (fids: string[], msg: PushMessage) => Promise<{ invalidTokens: string[] }>;

export const fcmSender: PushSender = async (fids, msg) => {
  const res = await getMessaging().sendEachForMulticast({
    fids,
    notification: { title: msg.title, body: msg.body, ...(msg.imageUrl ? { imageUrl: msg.imageUrl } : {}) },
    data: msg.data,
    android: { priority: "high", notification: { channelId: msg.channel ?? "orders" } },
    apns: {
      payload: { aps: { sound: "default", ...(msg.imageUrl ? { "mutable-content": 1 } : {}) } },
      ...(msg.imageUrl ? { fcmOptions: { imageUrl: msg.imageUrl } } : {}),
    },
  });
  const invalidTokens = res.responses
    .map((r, i) => (!r.success && /not-registered|invalid-registration|invalid-argument/.test(r.error?.code ?? "") ? fids[i] : null))
    .filter((t): t is string => t !== null);
  return { invalidTokens };
};

/** يبعت لكل أجهزة العميل ويمسح اللي مبقتش شغالة. false لو مفيش أجهزة أو الإرسال فشل. */
export async function sendToUser(db: Firestore, uid: string, msg: PushMessage, send: PushSender, tokens?: string[]): Promise<boolean> {
  const userRef = db.doc(`users/${uid}`);
  const fids = tokens ?? ((await userRef.get()).data() as UserProfile | undefined)?.fcmTokens ?? [];
  if (!fids.length) return false;
  try {
    const { invalidTokens } = await send(fids, msg);
    if (invalidTokens.length) await userRef.update({ fcmTokens: FieldValue.arrayRemove(...invalidTokens) });
    return invalidTokens.length < fids.length;
  } catch (e) {
    logger.warn("push failed", { uid, error: String(e) });
    return false;
  }
}
