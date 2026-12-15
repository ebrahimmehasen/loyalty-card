"use client";

import { useEffect, useSyncExternalStore } from "react";

type Mode = "light" | "dark" | "system";
const LABELS: Record<Mode, string> = { light: "فاتح", dark: "غامق", system: "النظام" };
const EVENT = "theme-change";

function apply(mode: Mode) {
  const dark =
    mode === "dark" || (mode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

const getMode = (): Mode => (localStorage.getItem("theme") as Mode) || "system";

export function ThemeToggle() {
  const mode = useSyncExternalStore<Mode>(subscribe, getMode, () => "system");

  // لو على "النظام"، نتابع تغيير إعداد الجهاز
  useEffect(() => {
    if (mode !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => apply("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [mode]);

  const select = (m: Mode) => {
    localStorage.setItem("theme", m);
    apply(m);
    window.dispatchEvent(new Event(EVENT));
  };

  return (
    <div role="radiogroup" aria-label="المظهر" className="inline-flex rounded-full border border-border bg-surface p-1 text-sm">
      {(Object.keys(LABELS) as Mode[]).map((m) => (
        <button
          key={m}
          role="radio"
          aria-checked={mode === m}
          onClick={() => select(m)}
          className={`rounded-full px-3 py-1.5 transition-colors ${
            mode === m ? "bg-primary text-on-primary" : "text-muted hover:text-text"
          }`}
        >
          {LABELS[m]}
        </button>
      ))}
    </div>
  );
}
