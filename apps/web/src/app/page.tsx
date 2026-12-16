import Link from "next/link";
import { siteConfig } from "@/lib/config";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col">
      <main className="grid flex-1 place-items-center px-6 py-16">
        <div className="max-w-md text-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- SVG صغير ثابت */}
          <img src="/logo.svg" alt="" width={72} height={72} className="mx-auto size-18 shadow-soft-md rounded-[22%]" />
          <h1 className="mt-6 text-3xl font-bold">Loyalty Card</h1>
          <p className="mt-3 text-muted">كارت ولاء واحد لكل كافيهاتك المفضلة. اعمل Scan في الفرع، اجمع الأختام، واطلب من المنيو بنقطتين بدل نقطة.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a
              href={siteConfig.playStoreUrl}
              className="inline-flex h-12 items-center rounded-md bg-primary px-6 font-semibold text-on-primary shadow-soft-sm hover:brightness-110"
            >
              Google Play
            </a>
            <a href={siteConfig.appStoreUrl} className="inline-flex h-12 items-center rounded-md border border-border bg-surface px-6 font-semibold hover:bg-surface-muted">
              App Store
            </a>
          </div>
          <Link href="/dashboard" className="mt-6 inline-block text-sm text-muted underline hover:text-text">
            دخول أصحاب المحلات
          </Link>
        </div>
      </main>
      <footer className="border-t border-border">
        <nav className="mx-auto flex max-w-3xl flex-wrap justify-center gap-x-6 gap-y-2 px-6 py-6 text-sm text-muted">
          <Link href="/privacy" className="hover:text-text">
            سياسة الخصوصية
          </Link>
          <Link href="/delete-account" className="hover:text-text">
            مسح الحساب
          </Link>
          <a href={`mailto:${siteConfig.supportEmail}`} className="hover:text-text" dir="ltr">
            {siteConfig.supportEmail}
          </a>
        </nav>
      </footer>
    </div>
  );
}
