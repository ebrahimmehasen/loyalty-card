"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { BrandThemeProvider } from "@/components/theme/brand-theme-provider";
import { Spinner } from "@/components/ui/button";
import { useAuth } from "./auth-provider";
import { BrandLogo } from "./brand-logo";
import { Topbar } from "./dashboard-shell";
import { useBrands } from "./data";

/** اختيار البراند. لو الموظف عنده براند واحد بيدخل عليه على طول */
export function BrandsHome() {
  const { staff } = useAuth();
  const router = useRouter();
  const { data: brands, loading } = useBrands(staff?.role === "super_admin" ? "all" : (staff?.brandIds ?? []));
  const only = !loading && staff?.role !== "super_admin" && brands.length === 1 ? brands[0].id : null;

  const isAdmin = staff?.role === "super_admin";
  useEffect(() => {
    // الأدمن ليه لوحته (/admin)، وبيدخل على أي براند من "افتح كأدمن"
    if (isAdmin) router.replace("/admin");
    else if (only) router.replace(`/dashboard/brands/${only}`);
  }, [only, isAdmin, router]);

  return (
    <div className="min-h-dvh">
      <Topbar />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-bold">البراندات</h1>
        <p className="mt-1 text-muted">اختار البراند اللي عايز تديره.</p>
        {loading || only || isAdmin ? (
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
                  href={`/dashboard/brands/${b.id}`}
                  className="group flex items-center gap-4 rounded-xl border border-border bg-surface p-5 shadow-soft-sm transition hover:-translate-y-0.5 hover:shadow-soft-md"
                >
                  <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-primary text-2xl text-on-primary">
                    <BrandLogo src={b.logo} />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-lg font-bold">{b.name}</span>
                    <span className="text-sm text-muted">
                      {b.reward.stampsRequired} ختم = {b.reward.rewardTitle}
                    </span>
                  </span>
                  <span className="ms-auto text-muted transition group-hover:-translate-x-1">←</span>
                </Link>
              </BrandThemeProvider>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
