"use client";

import Link from "next/link";
import { BrandThemeProvider } from "@/components/theme/brand-theme-provider";
import { Spinner } from "@/components/ui/button";
import { useAuth } from "./auth-provider";
import { useBrands } from "./data";
import { BrandLogo } from "./brand-logo";

/** البراندات اللي الموظف يقدر يديرها */
export function BrandsHome() {
  const { staff } = useAuth();
  const { data: brands, loading } = useBrands(staff?.role === "super_admin" ? "all" : (staff?.brandIds ?? []));

  return (
    <section>
      <h1 className="text-2xl font-bold">البراندات</h1>
      <p className="mt-1 text-muted">اختار البراند عشان تعدّل إشعارات القرب ونطاق الفروع.</p>
      {loading ? (
        <div className="mt-10 grid place-items-center text-muted">
          <Spinner className="size-6" />
        </div>
      ) : brands.length === 0 ? (
        <p className="mt-10 rounded-lg border border-dashed border-border p-8 text-center text-muted">مفيش براندات على الحساب ده.</p>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {brands.map((b) => (
            <BrandThemeProvider key={b.id} theme={b.theme}>
              <Link
                href={staff?.role === "branch_manager" ? `/dashboard/brands/${b.id}/branches` : `/dashboard/brands/${b.id}/notifications`}
                className="group flex items-center gap-4 rounded-xl border border-border bg-surface p-5 shadow-soft-sm transition hover:-translate-y-0.5 hover:shadow-soft-md"
              >
                <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-primary text-2xl text-on-primary">
                  <BrandLogo src={b.logo} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-lg font-bold">{b.name}</span>
                  <span className="text-sm text-muted">
                    {b.reward.stampsRequired} ختم ← {b.reward.rewardTitle}
                  </span>
                </span>
                <span className="ms-auto text-muted transition group-hover:-translate-x-1">←</span>
              </Link>
            </BrandThemeProvider>
          ))}
        </div>
      )}
    </section>
  );
}
