import { Suspense } from "react";
import { SubscriptionsPage } from "@/components/admin/subscriptions-page";

export const instant = false;

export default function Page() {
  return (
    <Suspense>
      <SubscriptionsPage />
    </Suspense>
  );
}
