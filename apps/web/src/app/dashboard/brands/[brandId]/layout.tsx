import { Suspense } from "react";
import { BrandFrame } from "@/components/dashboard/brand-frame";
import { Spinner } from "@/components/ui/button";

export const instant = false;

export default function BrandLayout({ children, params }: LayoutProps<"/dashboard/brands/[brandId]">) {
  return (
    <Suspense
      fallback={
        <div className="grid place-items-center py-20 text-muted">
          <Spinner className="size-6" />
        </div>
      }
    >
      <BrandFrame params={params}>{children}</BrandFrame>
    </Suspense>
  );
}
