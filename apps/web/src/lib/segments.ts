/**
 * شرايح الحملات. نفس inSegment في functions/src/campaign/sendCampaign.ts — لازم يفضلوا متطابقين.
 */
export type SegmentType = "all" | "inactive" | "nearReward";
export interface Segment {
  type: SegmentType;
  days?: number;
}
const DAY_MS = 24 * 60 * 60 * 1000;

export function inSegment(
  card: { stamps: number; lastStampAt?: { toMillis(): number }; joinedAt?: { toMillis(): number } },
  seg: Segment,
  stampsRequired: number,
  now: number = Date.now(),
): boolean {
  switch (seg.type) {
    case "all":
      return true;
    case "inactive": {
      const last = (card.lastStampAt ?? card.joinedAt)?.toMillis() ?? 0;
      return now - last >= (seg.days ?? 14) * DAY_MS;
    }
    case "nearReward": {
      const remaining = stampsRequired - (card.stamps ?? 0);
      return remaining >= 1 && remaining <= 3;
    }
  }
}

export const MAX_BRAND_CAMPAIGNS_PER_DAY = 2;
export const CAMPAIGN_TITLE_MAX = 65;
export const CAMPAIGN_BODY_MAX = 180;

export function segmentLabel(seg: Segment): string {
  if (seg.type === "all") return "كل العملاء";
  if (seg.type === "nearReward") return "القريبين من المكافأة";
  return `غايبين ${seg.days ?? 14} يوم أو أكتر`;
}
