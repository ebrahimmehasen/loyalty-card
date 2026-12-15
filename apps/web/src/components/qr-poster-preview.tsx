"use client";

import { useEffect, useState } from "react";
import { renderQrPoster, type QrPosterInput } from "@/lib/qr-poster";

/** معاينة البوستر زي ما هيتطبع. */
export function QrPosterPreview(props: QrPosterInput) {
  const [src, setSrc] = useState<string | null>(null);
  const key = JSON.stringify(props);

  useEffect(() => {
    let cancelled = false;
    const input = JSON.parse(key) as QrPosterInput;
    const t = setTimeout(async () => {
      const canvas = await renderQrPoster(input);
      if (!cancelled) setSrc(canvas.toDataURL("image/jpeg", 0.8));
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [key]);

  return (
    <div className="aspect-[148/210] w-full max-w-xs overflow-hidden rounded-lg border border-border bg-surface shadow-soft-lg">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={`بوستر QR لفرع ${props.branchName}`} className="size-full object-cover" />
      ) : (
        <div className="size-full animate-pulse bg-surface-muted" />
      )}
    </div>
  );
}
