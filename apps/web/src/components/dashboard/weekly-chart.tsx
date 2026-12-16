"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

export interface DayPoint {
  label: string;
  full: string;
  visits: number;
  orders: number;
}

const SERIES = [
  { key: "visits", label: "زيارات (أختام)", color: "var(--s1)" },
  { key: "orders", label: "طلبات التطبيق", color: "var(--s2)" },
] as const;

/**
 * أعمدة مجمّعة لآخر 7 أيام. ألوان متراجعة بالـ validator (dataviz):
 * light #257de0/#f47230، dark #338ced/#e76624. البرتقالي في الفاتح أقل من 3:1
 * فلازم Tooltip + عرض الجدول.
 */
export function WeeklyChart({ days }: { days: DayPoint[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);
  // العرض الحقيقي عشان النص في الـ SVG يفضل بحجمه (من غير scale)
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [asTable]);
  const max = Math.max(4, ...days.flatMap((d) => [d.visits, d.orders]));
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1];

  const H = 240;
  const padTop = 12;
  const padBottom = 28;
  const padStart = 32;
  const plotH = H - padTop - padBottom;
  const groupW = (W - padStart) / days.length;
  const barW = Math.max(6, Math.min(20, groupW / 3.2));
  const y = (v: number) => padTop + plotH - (v / top) * plotH;
  // RTL: أول يوم (الأقدم) على اليمين
  const gx = (i: number) => W - (i + 0.5) * groupW;

  const totals = { visits: days.reduce((s, d) => s + d.visits, 0), orders: days.reduce((s, d) => s + d.orders, 0) };

  return (
    <div className="[--s1:#257de0] [--s2:#f47230] dark:[--s1:#338ced] dark:[--s2:#e76624]">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <ul className="flex flex-wrap gap-4 text-sm">
          {SERIES.map((s) => (
            <li key={s.key} className="flex items-center gap-2">
              <span className="size-3 rounded-sm" style={{ background: s.color }} aria-hidden />
              <span className="text-muted">{s.label}</span>
              <span className="font-bold tabular-nums">{totals[s.key]}</span>
            </li>
          ))}
        </ul>
        <button onClick={() => setAsTable(!asTable)} className="text-sm font-medium text-primary hover:underline">
          {asTable ? "عرض الرسم" : "عرض كجدول"}
        </button>
      </div>

      {asTable ? (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-muted">
              <th className="py-2 text-start font-medium">اليوم</th>
              {SERIES.map((s) => (
                <th key={s.key} className="py-2 text-end font-medium">
                  {s.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.full} className="border-b border-border/60">
                <td className="py-2">{d.full}</td>
                <td className="py-2 text-end tabular-nums">{d.visits}</td>
                <td className="py-2 text-end tabular-nums">{d.orders}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="relative" ref={box}>
          <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} direction="ltr" className="block max-w-full" role="img" aria-label="الزيارات والطلبات في آخر 7 أيام" onMouseLeave={() => setHover(null)}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={0} x2={W - padStart + 8} y1={y(t)} y2={y(t)} className="stroke-border" strokeWidth={1} strokeDasharray={t === 0 ? undefined : "3 4"} />
                <text x={W - 4} y={y(t) + 4} textAnchor="end" className="fill-muted text-xs tabular-nums">
                  {t}
                </text>
              </g>
            ))}
            {days.map((d, i) => {
              const cx = gx(i) - padStart / 2;
              return (
                <g key={d.full} onMouseEnter={() => setHover(i)}>
                  {/* منطقة hover أكبر من الأعمدة */}
                  <rect x={cx - groupW / 2} y={padTop} width={groupW} height={plotH} className={cn("fill-transparent", hover === i && "fill-surface-muted/60")} />
                  {SERIES.map((s, si) => {
                    const v = d[s.key];
                    const h = Math.max(0, y(0) - y(v));
                    // فاصل 2px بين العمودين
                    const x = si === 0 ? cx + 1 : cx - barW - 1;
                    return v > 0 ? <path key={s.key} d={roundedTop(x, y(v), barW, h, 4)} fill={s.color} /> : null;
                  })}
                  <text x={cx} y={H - 8} textAnchor="middle" className={cn("text-[12px]", i === days.length - 1 ? "fill-text font-bold" : "fill-muted")}>
                    {d.label}
                  </text>
                </g>
              );
            })}
          </svg>
          {hover !== null && (
            <div
              className="pointer-events-none absolute top-0 z-10 min-w-36 -translate-x-1/2 rounded-md border border-border bg-surface p-3 text-sm shadow-soft-md"
              style={{ left: `${((gx(hover) - padStart / 2) / W) * 100}%` }}
            >
              <div className="mb-1.5 font-bold">{days[hover].full}</div>
              {SERIES.map((s) => (
                <div key={s.key} className="flex items-center justify-between gap-4">
                  <span className="flex items-center gap-1.5 text-muted">
                    <span className="size-2.5 rounded-sm" style={{ background: s.color }} />
                    {s.label}
                  </span>
                  <span className="font-semibold tabular-nums">{days[hover][s.key]}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function niceTicks(max: number): number[] {
  const step = max <= 5 ? 1 : max <= 10 ? 2 : max <= 25 ? 5 : max <= 50 ? 10 : Math.ceil(max / 5 / 10) * 10;
  const out: number[] = [];
  for (let v = 0; v <= max + step - 1 && out.length < 8; v += step) out.push(v);
  if (out[out.length - 1] < max) out.push(out[out.length - 1] + step);
  return out;
}

/** عمود بزوايا 4px من فوق بس (الطرف اللي عليه الداتا) */
function roundedTop(x: number, top: number, w: number, h: number, r: number) {
  const rr = Math.min(r, h, w / 2);
  const bottom = top + h;
  return `M${x},${bottom} V${top + rr} Q${x},${top} ${x + rr},${top} H${x + w - rr} Q${x + w},${top} ${x + w},${top + rr} V${bottom} Z`;
}
