import { cn } from "@/lib/cn";

/** صورة العميل أو أول حرف من اسمه */
export function CustomerAvatar({ name, src, className }: { name: string; src?: string; className?: string }) {
  return (
    <span className={cn("grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-primary/10 font-bold text-primary", className)}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- صورة العميل من Storage
        <img src={src} alt="" className="size-full object-cover" />
      ) : (
        name.trim().slice(0, 1) || "؟"
      )}
    </span>
  );
}

/** رقم الموبايل بشكل مصري: +201012345678 → 0101 234 5678 */
export function formatPhone(p?: string) {
  if (!p) return "";
  const local = p.startsWith("+20") ? "0" + p.slice(3) : p;
  return local.length === 11 ? `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}` : local;
}
