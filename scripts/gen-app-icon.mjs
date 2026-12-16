// أيقونة التطبيق (كوباية جوه ختم). الألوان من tokens.json.
// بيولّد: صور الأيقونة للموبايل (apps/mobile/assets/icon/) وأيقونات الويب (apps/web/src/app/ و public/logo.svg).
// بعده في apps/mobile: dart run flutter_launcher_icons
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sharp = createRequire(path.join(root, "apps/web/package.json"))("sharp");
const tokens = JSON.parse(fs.readFileSync(path.join(root, "packages/design-tokens/tokens.json"), "utf8"));
const { primary: BG, accent: RING } = tokens.color.light;
const CUP = "#FFF4E6";

/** الرسمة نفسها في مساحة 1024، متمركزة. scale بيصغّرها حوالين النص (لأيقونات أندرويد المتكيّفة) */
function mark({ ring = RING, cup = CUP, scale = 1 } = {}) {
  return `<g transform="translate(512 512) scale(${scale}) translate(-512 -512)">
  <circle cx="512" cy="512" r="300" fill="none" stroke="${ring}" stroke-width="26"/>
  <circle cx="512" cy="512" r="250" fill="none" stroke="${ring}" stroke-width="10" stroke-dasharray="26 20"/>
  <g transform="translate(500 540) scale(0.95)">
    <g fill="none" stroke="${ring}" stroke-width="16" stroke-linecap="round">
      <path d="M-50 -150 q-22 -30 0 -60 q22 -30 0 -60"/><path d="M0 -150 q-22 -30 0 -60 q22 -30 0 -60"/><path d="M50 -150 q-22 -30 0 -60 q22 -30 0 -60"/>
    </g>
    <path d="M-140 -110 H140 L122 70 Q116 130 56 130 H-56 Q-116 130 -122 70 Z" fill="${cup}"/>
    <path d="M136 -60 h22 a62 62 0 0 1 0 124 h-34" fill="none" stroke="${cup}" stroke-width="30" stroke-linecap="round"/>
    <rect x="-180" y="150" width="360" height="30" rx="15" fill="${cup}"/>
  </g>
</g>`;
}

const svg = (body, bg) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">${bg ? `<rect width="1024" height="1024" fill="${bg}"/>` : ""}${body}</svg>`;

const full = svg(mark(), BG);
// أندرويد: flutter_launcher_icons بيحط inset 16% لوحده، فالرسمة بتفضل جوه الدايرة الآمنة
const foreground = svg(mark());
const monochrome = svg(mark({ ring: "#FFFFFF", cup: "#FFFFFF" }));

const out = (p) => path.join(root, p);
const png = (s, size, file) => sharp(Buffer.from(s)).resize(size, size).png().toFile(out(file));

await png(full, 1024, "apps/mobile/assets/icon/icon.png");
await png(foreground, 1024, "apps/mobile/assets/icon/foreground.png");
await png(monochrome, 1024, "apps/mobile/assets/icon/monochrome.png");

// الويب: Next بيقرا app/icon.svg و app/apple-icon.png و app/favicon.ico لوحده
const rounded = svg(`<clipPath id="c"><rect width="1024" height="1024" rx="230"/></clipPath><g clip-path="url(#c)"><rect width="1024" height="1024" fill="${BG}"/>${mark()}</g>`);
fs.writeFileSync(out("apps/web/src/app/icon.svg"), rounded);
fs.writeFileSync(out("apps/web/public/logo.svg"), rounded);
await png(full, 180, "apps/web/src/app/apple-icon.png");

// favicon.ico: صور PNG جوه ملف ICO (كل المتصفحات بتقبلها)
const sizes = [16, 32, 48];
const pngs = await Promise.all(sizes.map((s) => sharp(Buffer.from(rounded)).resize(s, s).png().toBuffer()));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((s, i) => {
  const e = 6 + i * 16;
  header.writeUInt8(s, e);
  header.writeUInt8(s, e + 1);
  header.writeUInt16LE(1, e + 4);
  header.writeUInt16LE(32, e + 6);
  header.writeUInt32LE(pngs[i].length, e + 8);
  header.writeUInt32LE(offset, e + 12);
  offset += pngs[i].length;
});
fs.writeFileSync(out("apps/web/src/app/favicon.ico"), Buffer.concat([header, ...pngs]));

console.log("app icon generated");
