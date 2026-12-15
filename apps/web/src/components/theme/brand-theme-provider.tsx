import type { ReactNode } from "react";
import { brandThemeToCssVars, type BrandTheme } from "@/lib/brand-theme";

/**
 * بيطبّق ثيم البراند على كل اللي جوّاه عن طريق CSS variables.
 * لو مفيش theme، بيستخدم الألوان الافتراضية للمنصة.
 */
export function BrandThemeProvider({
  theme,
  children,
  className,
}: {
  theme?: BrandTheme | null;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div style={theme ? brandThemeToCssVars(theme) : undefined} className={className}>
      {children}
    </div>
  );
}
