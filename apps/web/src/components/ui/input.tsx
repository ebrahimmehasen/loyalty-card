import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  leading?: ReactNode;
}

export function Input({ label, hint, error, leading, className, id, ...props }: InputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const msgId = `${inputId}-msg`;
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium text-text">
          {label}
        </label>
      )}
      <div
        dir={props.dir}
        className={cn(
          "flex h-12 items-center gap-2 rounded-md border bg-surface px-4 transition-colors",
          "focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20",
          error ? "border-danger" : "border-border"
        )}
      >
        {leading && <span className="text-muted">{leading}</span>}
        <input
          id={inputId}
          aria-invalid={!!error || undefined}
          aria-describedby={hint || error ? msgId : undefined}
          className={cn("h-full w-full bg-transparent text-base text-text outline-none placeholder:text-muted/70", className)}
          {...props}
        />
      </div>
      {(error || hint) && (
        <p id={msgId} className={cn("text-sm", error ? "text-danger" : "text-muted")}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
