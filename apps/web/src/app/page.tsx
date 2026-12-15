import Link from "next/link";

export default function Home() {
  return (
    <main className="grid min-h-screen place-items-center px-6">
      <div className="max-w-md text-center">
        <div className="mx-auto grid size-16 place-items-center rounded-xl bg-primary text-3xl text-on-primary shadow-soft-md">☕</div>
        <h1 className="mt-6 text-3xl font-bold">كارت الولاء</h1>
        <p className="mt-3 text-muted">المنصة لسه في مرحلة الإعداد. راجع نظام التصميم الأول.</p>
        <Link
          href="/design"
          className="mt-8 inline-flex h-12 items-center rounded-md bg-primary px-6 font-semibold text-on-primary shadow-soft-sm hover:brightness-110"
        >
          افتح صفحة التصميم
        </Link>
      </div>
    </main>
  );
}
