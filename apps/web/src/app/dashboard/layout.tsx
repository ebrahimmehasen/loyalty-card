import type { Metadata } from "next";
import { AuthProvider } from "@/components/dashboard/auth-provider";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

// اللوحة كلها بتترسم في المتصفح ورا Login (Firebase Auth في العميل)، فمفيش shell ثابت يتعمله prerender
export const instant = false;

export const metadata: Metadata = { title: "اللوحة · Loyalty Card", robots: { index: false } };

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <AuthProvider>
      <DashboardShell>{children}</DashboardShell>
    </AuthProvider>
  );
}
