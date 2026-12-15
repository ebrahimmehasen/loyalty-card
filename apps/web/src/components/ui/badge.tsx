import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type Tone = "primary" | "accent" | "neutral" | "success" | "danger" | "warning";

const tones: Record<Tone, string> = {
  primary: "bg-primary text-on-primary",
  accent: "bg-accent text-on-accent",
  neutral: "bg-surface-muted text-text",
  success: "bg-success/15 text-success",
  danger: "bg-danger/15 text-danger",
  warning: "bg-warning/15 text-warning",
};

export function Badge({ tone = "neutral", className, ...props }: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold", tones[tone], className)}
      {...props}
    />
  );
}
