// يولّد ملفات التوكنز للويب وFlutter من packages/design-tokens/tokens.json
// تشغيل: npm run tokens  (من جذر الريبو)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const t = JSON.parse(readFileSync(resolve(root, "packages/design-tokens/tokens.json"), "utf8"));
const header = "AUTO-GENERATED from packages/design-tokens/tokens.json — لا تعدّل يدوياً. شغّل npm run tokens";

const kebab = (s) => s.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase());
const hexToRgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

// ---------- Web (CSS variables) ----------
const cssColors = (mode) =>
  Object.entries(t.color[mode]).map(([k, v]) => `  --${kebab(k)}: ${v};`).join("\n");

const css = `/* ${header} */

:root {
${cssColors("light")}
${Object.entries(t.spacing).map(([k, v]) => `  --lc-space-${k}: ${v}px;`).join("\n")}
${Object.entries(t.radius).map(([k, v]) => `  --lc-radius-${k}: ${v}px;`).join("\n")}
${Object.entries(t.shadow).map(([k, s]) => `  --lc-shadow-${k}: 0 ${s.y}px ${s.blur}px ${hexToRgba(s.color, s.opacity)};`).join("\n")}
${Object.entries(t.fontSize).map(([k, v]) => `  --lc-text-${k}: ${v / 16}rem;`).join("\n")}
}

.dark {
${cssColors("dark")}
${Object.entries(t.shadow).map(([k, s]) => `  --lc-shadow-${k}: 0 ${s.y}px ${s.blur}px rgba(0, 0, 0, ${Math.min(s.opacity * 3, 0.5)});`).join("\n")}
}
`;
const cssPath = resolve(root, "apps/web/src/styles/tokens.css");
mkdirSync(dirname(cssPath), { recursive: true });
writeFileSync(cssPath, css);

// ---------- Flutter (Dart constants) ----------
const dartColor = (hex) => `Color(0xFF${hex.slice(1).toUpperCase()})`;
const dartColors = (mode) =>
  Object.entries(t.color[mode]).map(([k, v]) => `  static const ${k} = ${dartColor(v)};`).join("\n");
const dartKey = (k) => (/^\d/.test(k) ? `x${k}` : k);

const dart = `// ${header}
// ignore_for_file: constant_identifier_names

import 'package:material_ui/material_ui.dart';

abstract final class LcColorsLight {
${dartColors("light")}
}

abstract final class LcColorsDark {
${dartColors("dark")}
}

abstract final class LcSpacing {
${Object.entries(t.spacing).map(([k, v]) => `  static const double ${dartKey(k)} = ${v};`).join("\n")}
}

abstract final class LcRadius {
${Object.entries(t.radius).map(([k, v]) => `  static const double ${k} = ${v};`).join("\n")}
}

abstract final class LcFontSize {
${Object.entries(t.fontSize).map(([k, v]) => `  static const double ${k} = ${v};`).join("\n")}
}

abstract final class LcShadows {
${Object.entries(t.shadow)
  .map(
    ([k, s]) =>
      `  static List<BoxShadow> ${k}(Brightness b) => [\n    BoxShadow(\n      offset: const Offset(0, ${s.y}),\n      blurRadius: ${s.blur},\n      color: (b == Brightness.dark ? const Color(0xFF000000) : ${dartColor(s.color)})\n          .withValues(alpha: b == Brightness.dark ? ${Math.min(s.opacity * 3, 0.5).toFixed(2)} : ${s.opacity}),\n    ),\n  ];`
  )
  .join("\n")}
}

abstract final class LcFont {
  static const family = '${t.font.family}';
  static const fallback = '${t.font.fallback}';
}
`;
const dartPath = resolve(root, "apps/mobile/lib/theme/tokens.g.dart");
mkdirSync(dirname(dartPath), { recursive: true });
writeFileSync(dartPath, dart);

console.log("✓ tokens →", cssPath, "\n✓ tokens →", dartPath);
