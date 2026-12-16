import { BrandDesignEditor } from "@/components/admin/brand-design-editor";

export const instant = false;

export default function Page({ params }: PageProps<"/admin/brands/[brandId]/design">) {
  return <BrandDesignEditor params={params} />;
}
