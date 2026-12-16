"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { BrandLogo } from "./brand-logo";

type Os = "ios" | "android";

/** شكل إشعار حقيقي على شاشة القفل (iOS أو Android) بلون البراند */
export function PhonePreview({ title, body, brandName, logo, image }: { title: string; body: string; brandName: string; logo?: string; image?: string }) {
  const [os, setOs] = useState<Os>("ios");
  const picture = image ? (
    // eslint-disable-next-line @next/next/no-img-element -- معاينة صورة الإعلان
    <img src={image} alt="" className="mt-2 aspect-[2/1] w-full rounded-xl object-cover" />
  ) : null;
  const icon = (
    <span className="grid size-full place-items-center overflow-hidden bg-primary text-on-primary">
      <BrandLogo src={logo} />
    </span>
  );

  return (
    <div>
      <div className="mb-3 flex justify-center gap-1 rounded-full bg-surface-muted p-1 text-sm" role="tablist" aria-label="شكل الموبايل">
        {(["ios", "android"] as const).map((o) => (
          <button
            key={o}
            role="tab"
            aria-selected={os === o}
            onClick={() => setOs(o)}
            className={cn("flex-1 rounded-full px-3 py-1.5 font-medium", os === o ? "bg-surface shadow-soft-sm" : "text-muted")}
          >
            {o === "ios" ? "iPhone" : "Android"}
          </button>
        ))}
      </div>

      <div className="mx-auto w-[300px] rounded-[44px] border-[10px] border-[#1c1917] bg-[#1c1917] shadow-soft-lg">
        <div
          className="relative h-[520px] overflow-hidden rounded-[34px]"
          style={{ background: "linear-gradient(160deg, var(--primary) 0%, color-mix(in srgb, var(--primary) 55%, #000) 100%)" }}
        >
          {/* الساعة */}
          <div className="pt-12 text-center text-white" dir="ltr">
            <div className="text-sm opacity-80">{os === "ios" ? "Tuesday, 15 December" : "Tue, Dec 15"}</div>
            <div className={cn("font-semibold leading-none tracking-tight", os === "ios" ? "mt-1 text-7xl" : "mt-2 text-6xl font-light")}>9:41</div>
          </div>

          {/* الإشعار */}
          <div className="absolute inset-x-3 top-48 animate-toast-in">
            {os === "ios" ? (
              <div className="rounded-[22px] bg-white/75 p-3 text-[#111] shadow-lg backdrop-blur-xl">
                <div className="flex items-start gap-2.5">
                  <span className="size-9 shrink-0 overflow-hidden rounded-[9px]">{icon}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[13px] font-semibold">{title}</span>
                      <span className="shrink-0 text-[11px] text-black/50">دلوقتي</span>
                    </div>
                    <p className="mt-0.5 line-clamp-4 text-[13px] leading-snug">{body}</p>
                    {picture}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-[26px] bg-[#f3eff4] p-3.5 text-[#1c1b1f] shadow-lg">
                <div className="flex items-center gap-2 text-[11px] text-black/60">
                  <span className="size-5 overflow-hidden rounded-full">{icon}</span>
                  <span>Loyalty Card</span>
                  <span>·</span>
                  <span>{brandName}</span>
                  <span>·</span>
                  <span>دلوقتي</span>
                </div>
                <div className="mt-1.5 text-[14px] font-semibold">{title}</div>
                <p className="mt-0.5 line-clamp-4 text-[13px] leading-snug text-black/75">{body}</p>
                {picture}
              </div>
            )}
          </div>

          <div className="absolute inset-x-0 bottom-2 flex justify-center">
            <span className="h-1 w-28 rounded-full bg-white/70" />
          </div>
        </div>
      </div>
    </div>
  );
}
