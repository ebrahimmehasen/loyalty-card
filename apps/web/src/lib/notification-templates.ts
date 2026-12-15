/**
 * قوالب إشعار القرب. نفس DEFAULT_TEMPLATES وfillTemplate في
 * functions/src/nearby/onNearBranch.ts — لازم يفضلوا متطابقين.
 */
export interface NotificationTemplate {
  title: string;
  body: string;
}
export type TemplateKey = "normal" | "nearReward" | "winback";
export type NotificationTemplates = Record<TemplateKey, NotificationTemplate>;

export const TEMPLATE_KEYS: TemplateKey[] = ["normal", "nearReward", "winback"];

export const DEFAULT_TEMPLATES: NotificationTemplates = {
  normal: {
    title: "☕ إنت قريب من {brandName}!",
    body: "فرع {branchName} على بُعد خطوات منك. اطلب من المنيو في التطبيق واكسب نقطتين بدل نقطة 🎁",
  },
  nearReward: { title: "فاضلك {remaining} نقط على {rewardTitle} ☕", body: "فرع {branchName} جنبك دلوقتي، عدّي علينا!" },
  winback: { title: "وحشتنا يا {firstName} 👋", body: "إنت قريب من فرع {branchName}. اطلب أونلاين وخد النقط ×2." },
};

/** نفس الحدود اللي في firestore.rules (validTemplate) */
export const TITLE_MAX = 65;
export const BODY_MAX = 180;

export const TEMPLATE_VARS = ["brandName", "branchName", "firstName", "remaining", "rewardTitle"] as const;
export type TemplateVar = (typeof TEMPLATE_VARS)[number];
export type TemplateVars = Record<TemplateVar, string>;

export function fillTemplate(t: NotificationTemplate, vars: TemplateVars): NotificationTemplate {
  const fill = (s: string) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? vars[k as TemplateVar] : m));
  return { title: fill(t.title), body: fill(t.body) };
}

/** متغيرات مكتوبة غلط (مش هتتملّى) */
export function unknownVars(s: string): string[] {
  return [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).filter((v) => !(TEMPLATE_VARS as readonly string[]).includes(v));
}
