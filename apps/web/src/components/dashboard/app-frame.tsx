"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { cn } from "@/lib/cn";
import { Topbar } from "./dashboard-shell";
import { Icon, type IconName } from "./icons";

export interface FrameNavItem {
  href: string;
  label: string;
  icon: IconName;
  /** رقم صغير جنب العنصر (طلبات جديدة، تنبيهات) */
  badge?: number;
  /** الصفحة الرئيسية للقسم: نشطة بس لو المسار مطابق بالظبط */
  exact?: boolean;
}
export interface FrameNavGroup {
  title?: string;
  items: FrameNavItem[];
}

/** هيكل اللوحة المشترك (البراند والأدمن): Sidebar يمين + Drawer على الموبايل + Topbar */
export function AppFrame({
  header,
  nav,
  topMiddle,
  topEnd,
  banner,
  children,
}: {
  header: ReactNode;
  nav: FrameNavGroup[];
  topMiddle?: ReactNode;
  topEnd?: ReactNode;
  banner?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const isActive = (i: FrameNavItem) => (i.exact ? path === i.href : path === i.href || path.startsWith(i.href + "/"));

  const sidebar = (
    <nav aria-label="أقسام اللوحة" className="flex flex-col gap-5 p-4">
      {header}
      {nav.map((group, gi) =>
        group.items.length ? (
          <div key={gi} className="flex flex-col gap-1">
            {group.title && <div className="px-3 pb-1 text-xs font-semibold text-muted">{group.title}</div>}
            {group.items.map((item) => {
              const active = isActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-md px-3 py-2.5 font-medium transition",
                    active ? "bg-primary text-on-primary shadow-soft-sm" : "text-text/80 hover:bg-surface-muted hover:text-text",
                  )}
                >
                  <Icon name={item.icon} />
                  <span className="flex-1">{item.label}</span>
                  {!!item.badge && (
                    <span
                      className={cn(
                        "grid min-w-6 place-items-center rounded-full px-1.5 text-xs font-bold tabular-nums",
                        active ? "bg-on-primary text-primary" : "animate-pulse bg-accent text-on-accent",
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        ) : null,
      )}
      {/* على الشاشات الأصغر من xl مفتاح الثيم بيبقى هنا بدل الـ Topbar */}
      <div className="px-2 pt-2 xl:hidden">
        <ThemeToggle />
      </div>
    </nav>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh overflow-y-auto border-e border-border bg-surface lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="القائمة">
          <button className="absolute inset-0 bg-black/40" aria-label="اقفل القائمة" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 start-0 w-72 overflow-y-auto bg-surface shadow-soft-lg">{sidebar}</aside>
        </div>
      )}
      <div className="min-w-0">
        {banner}
        <Topbar
          start={
            <button
              className="grid size-10 place-items-center rounded-md hover:bg-surface-muted lg:hidden"
              aria-label="افتح القائمة"
              onClick={() => setOpen(true)}
            >
              <Icon name="burger" />
            </button>
          }
          middle={topMiddle}
          end={topEnd}
        />
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      </div>
    </div>
  );
}
