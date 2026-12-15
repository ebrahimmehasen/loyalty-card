"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, use, type ReactNode } from "react";
import { BrandThemeProvider } from "@/components/theme/brand-theme-provider";
import { Spinner } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { canEditBrand, useAuth } from "./auth-provider";
import { useBrand, type BrandDoc } from "./data";
import { BrandLogo } from "./brand-logo";

const BrandContext = createContext<BrandDoc | null>(null);
export function useCurrentBrand() {
  const b = use(BrandContext);
  if (!b) throw new Error("useCurrentBrand outside BrandFrame");
  return b;
}

/** هيدر البراند + التابات، وكل اللي جوّاه بثيم البراند */
export function BrandFrame({ params, children }: { params: Promise<{ brandId: string }>; children: ReactNode }) {
  const { brandId } = use(params);
  const { staff } = useAuth();
  const { data: brand, loading } = useBrand(brandId);
  const path = usePathname();

  if (loading) {
    return (
      <div className="grid place-items-center py-20 text-muted">
        <Spinner className="size-6" />
      </div>
    );
  }
  const allowed = staff && (canEditBrand(staff, brandId) || staff.brandIds.includes(brandId));
  if (!brand || !allowed) {
    return <p className="rounded-lg border border-dashed border-border p-8 text-center text-muted">البراند ده مش موجود أو مش تبعك.</p>;
  }

  const tabs = [
    ...(canEditBrand(staff, brandId) ? [{ href: `/dashboard/brands/${brandId}/notifications`, label: "إشعارات القرب" }] : []),
    { href: `/dashboard/brands/${brandId}/branches`, label: "نطاق الفروع" },
  ];

  return (
    <BrandThemeProvider theme={brand.theme}>
      <BrandContext value={brand}>
        <div className="mb-6 flex flex-wrap items-center gap-4">
          <Link href="/dashboard" className="text-sm text-muted hover:text-text">
            البراندات →
          </Link>
          <span className="grid size-11 place-items-center overflow-hidden rounded-lg bg-primary text-xl text-on-primary">
            <BrandLogo src={brand.logo} />
          </span>
          <h1 className="text-2xl font-bold">{brand.name}</h1>
        </div>
        <nav className="mb-6 flex gap-1 border-b border-border" aria-label="أقسام البراند">
          {tabs.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              aria-current={path === t.href ? "page" : undefined}
              className={cn(
                "-mb-px border-b-2 px-4 py-2.5 font-medium transition",
                path === t.href ? "border-primary text-text" : "border-transparent text-muted hover:text-text",
              )}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        {children}
      </BrandContext>
    </BrandThemeProvider>
  );
}
