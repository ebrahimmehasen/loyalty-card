import "server-only";
import { connection } from "next/server";
import type { BrandTheme } from "@/lib/brand-theme";
import { adminDb } from "./firebase-admin";

/** بيانات عامة بس (من غير اشتراك أو أي حاجة حساسة) لصفحة /s/[token] */
export interface PublicBranchInfo {
  branchName: string;
  address: string;
  isActive: boolean;
  brandName: string;
  logoUrl?: string;
  theme: BrandTheme;
  rewardTitle: string;
  stampsRequired: number;
}

const TOKEN_RE = /^[A-Za-z0-9_-]{1,128}$/;

export async function getBranchByToken(token: string): Promise<PublicBranchInfo | null> {
  if (!TOKEN_RE.test(token)) return null;
  // داتا حيّة (الفرع ممكن يتقفل في أي وقت): تتجاب وقت الطلب مش وقت الـ build
  await connection();
  const priv = await adminDb.collection("branchPrivate").where("qrToken", "==", token).limit(1).get();
  if (priv.empty) return null;

  const branchSnap = await adminDb.doc(`branches/${priv.docs[0].id}`).get();
  const branch = branchSnap.data();
  if (!branch) return null;
  const brand = (await adminDb.doc(`brands/${branch.brandId}`).get()).data();
  if (!brand) return null;

  return {
    branchName: branch.name,
    address: branch.address ?? "",
    isActive: branch.isActive === true,
    brandName: brand.name,
    logoUrl: brand.logo || undefined,
    theme: {
      primaryColor: brand.theme?.primaryColor ?? "#6B4226",
      accentColor: brand.theme?.accentColor ?? "#E8A33D",
      cardBackground: brand.theme?.cardBackground ?? brand.theme?.primaryColor ?? "#6B4226",
      stampIcon: brand.theme?.stampIcon ?? "cup",
    },
    rewardTitle: brand.reward?.rewardTitle ?? "",
    stampsRequired: brand.reward?.stampsRequired ?? 10,
  };
}
