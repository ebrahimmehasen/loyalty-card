"use client";

import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { Button, Spinner } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { useAuth } from "./auth-provider";

const roleLabel = { super_admin: "مدير السيستم", brand_owner: "صاحب البراند", branch_manager: "مدير فرع" } as const;

export function DashboardShell({ children }: { children: ReactNode }) {
  const { staff, loading, signOut } = useAuth();

  if (loading) {
    return (
      <div className="grid min-h-dvh place-items-center text-muted">
        <Spinner className="size-6" />
      </div>
    );
  }
  if (!staff) return <LoginScreen />;
  if (staff.role !== "super_admin" && staff.role !== "brand_owner" && staff.role !== "branch_manager") {
    return (
      <Centered>
        <h1 className="text-xl font-bold">الحساب ده مش حساب موظف</h1>
        <p className="mt-2 text-muted">اللوحة لأصحاب البراندات ومديري الفروع بس.</p>
        <Button variant="secondary" className="mt-6" onClick={signOut}>
          خروج
        </Button>
      </Centered>
    );
  }

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
          <Link href="/dashboard" className="flex items-center gap-2 font-bold">
            <span className="grid size-9 place-items-center rounded-md bg-primary text-on-primary">☕</span>
            <span>لوحة كارت الولاء</span>
          </Link>
          <div className="ms-auto flex items-center gap-2">
            <div className="hidden text-end text-sm leading-tight sm:block">
              <div className="font-medium">{staff.user.email}</div>
              <div className="text-muted">{roleLabel[staff.role]}</div>
            </div>
            <ThemeToggle />
            <Button variant="ghost" size="sm" onClick={signOut}>
              خروج
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}

function Centered({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh place-items-center px-4">
      <div className="w-full max-w-sm rounded-xl border border-border bg-surface p-8 text-center shadow-soft-md">{children}</div>
    </div>
  );
}

function LoginScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signIn(email.trim(), password);
    } catch (err) {
      const code = (err as { code?: string }).code ?? "";
      setError(
        code.includes("invalid-credential") || code.includes("wrong-password") || code.includes("user-not-found")
          ? "الإيميل أو الباسورد غلط"
          : code.includes("too-many-requests")
            ? "محاولات كتير. استنى شوية وجرّب تاني"
            : "مقدرناش ندخل دلوقتي. اتأكد من النت وجرّب تاني",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-dvh place-items-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-xl border border-border bg-surface p-8 shadow-soft-md">
        <div className="mb-6 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-lg bg-primary text-2xl text-on-primary">☕</span>
          <h1 className="mt-4 text-2xl font-bold">لوحة كارت الولاء</h1>
          <p className="mt-1 text-muted">لأصحاب البراندات ومديري الفروع</p>
        </div>
        <div className="flex flex-col gap-4">
          <Input label="الإيميل" type="email" dir="ltr" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input
            label="الباسورد"
            type="password"
            dir="ltr"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={error ?? undefined}
          />
          <Button type="submit" size="lg" fullWidth loading={busy}>
            دخول
          </Button>
        </div>
      </form>
    </div>
  );
}
