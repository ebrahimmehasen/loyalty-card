import Link from "next/link";
import type { ReactNode } from "react";

/** صفحة نص طويل (سياسة الخصوصية، مسح الحساب): عرض مريح للقراية ونفس ألوان المنصة */
export function LegalPage({ title, updated, children }: { title: string; updated?: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-6 py-4">
          <Link href="/" className="flex items-center gap-3 font-bold">
            {/* eslint-disable-next-line @next/next/no-img-element -- SVG صغير ثابت */}
            <img src="/logo.svg" alt="" width={36} height={36} className="size-9" />
            Loyalty Card
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-6 py-10">
        <h1 className="text-3xl font-bold">{title}</h1>
        {updated && <p className="mt-2 text-sm text-muted">آخر تحديث: {updated}</p>}
        <div className="legal mt-8 flex flex-col gap-4 leading-8 [&_h2]:mt-6 [&_h2]:text-xl [&_h2]:font-bold [&_ul>li]:ms-5 [&_ul>li]:list-disc [&_a:not([data-button])]:font-semibold [&_a:not([data-button])]:text-primary [&_a:not([data-button])]:underline">
          {children}
        </div>
      </main>
      <footer className="border-t border-border">
        <nav className="mx-auto flex max-w-3xl flex-wrap gap-x-6 gap-y-2 px-6 py-6 text-sm text-muted">
          <Link href="/privacy" className="hover:text-text">
            سياسة الخصوصية
          </Link>
          <Link href="/delete-account" className="hover:text-text">
            مسح الحساب
          </Link>
        </nav>
      </footer>
    </div>
  );
}
