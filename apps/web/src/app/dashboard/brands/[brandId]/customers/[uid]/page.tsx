import { CustomerDetail } from "@/components/dashboard/customer-detail";

export const instant = false;

export default function Page({ params }: PageProps<"/dashboard/brands/[brandId]/customers/[uid]">) {
  return <CustomerDetail params={params} />;
}
