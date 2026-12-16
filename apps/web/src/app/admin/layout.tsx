import type { Metadata } from "next";
import { AdminFrame } from "@/components/admin/admin-frame";
import { AuthProvider } from "@/components/dashboard/auth-provider";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

// زي لوحة البراند: بتترسم في المتصفح ورا Login، فمفيش shell ثابت يتعمله prerender
export const instant = false;

export const metadata: Metadata = { title: "لوحة الأدمن · Loyalty Card", robots: { index: false } };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <AuthProvider>
      <DashboardShell>
        <AdminFrame>{children}</AdminFrame>
      </DashboardShell>
    </AuthProvider>
  );
}
