/**
 * بوستر QR جاهز للطباعة (A5).
 * بيترسم على Canvas بدقة 300dpi عشان المتصفح بيرسم العربي صح بالخط بتاعنا،
 * وبعدين الصورة بتتحط في PDF.
 */
import QRCode from "qrcode";
import type { BrandTheme } from "./brand-theme";
import { contrastRatio, readableTextOn } from "./color";

export interface QrPosterInput {
  brandName: string;
  branchName: string;
  theme: BrandTheme;
  logoUrl?: string;
  url: string;
}

// A5 = 148 × 210 مم ← 300dpi
const W = 1748;
const H = 2480;
const ICONS = { cup: "☕", donut: "🍩", star: "★", custom: "●" } as const;

function fontFamily(): string {
  if (typeof document === "undefined") return "sans-serif";
  return getComputedStyle(document.body).fontFamily || "sans-serif";
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function renderQrPoster(input: QrPosterInput): Promise<HTMLCanvasElement> {
  const { theme } = input;
  const family = fontFamily();
  await Promise.all([
    document.fonts.load(`700 120px ${family}`),
    document.fonts.load(`400 60px ${family}`),
  ]).catch(() => undefined);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.direction = "rtl";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const primary = theme.primaryColor;
  const accent = theme.accentColor;
  const onPrimary = readableTextOn(primary);
  const ink = "#1F1A17";
  const muted = "#7A6F66";

  // الخلفية
  ctx.fillStyle = "#FAF7F2";
  ctx.fillRect(0, 0, W, H);

  // الهيدر بلون البراند بحافة دايرية تحت
  const headerH = 900;
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, headerH - 120);
  ctx.quadraticCurveTo(W / 2, headerH + 80, 0, headerH - 120);
  ctx.closePath();
  ctx.fill();

  // دواير ديكور خفيفة
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = onPrimary;
  ctx.beginPath();
  ctx.arc(W - 120, 140, 260, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(100, headerH - 260, 180, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // اللوجو
  const logoR = 150;
  const logoY = 300;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.18)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(W / 2, logoY, logoR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const logo = input.logoUrl ? await loadImage(input.logoUrl) : null;
  if (logo) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(W / 2, logoY, logoR - 10, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(logo, W / 2 - logoR, logoY - logoR, logoR * 2, logoR * 2);
    ctx.restore();
  } else {
    ctx.fillStyle = readableTextOn(accent);
    ctx.font = `140px ${family}`;
    ctx.fillText(ICONS[theme.stampIcon] ?? "☕", W / 2, logoY + 8);
  }

  // اسم البراند والفرع
  ctx.fillStyle = onPrimary;
  ctx.font = `700 120px ${family}`;
  ctx.fillText(input.brandName, W / 2, 570, W - 200);
  ctx.globalAlpha = 0.85;
  ctx.font = `400 64px ${family}`;
  ctx.fillText(`فرع ${input.branchName}`, W / 2, 690, W - 200);
  ctx.globalAlpha = 1;

  // كارت الـ QR
  const cardW = 1180;
  const cardX = (W - cardW) / 2;
  const cardY = 960;
  const cardH = 1180;
  ctx.save();
  ctx.shadowColor = "rgba(31,26,23,0.14)";
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 20;
  ctx.fillStyle = "#FFFFFF";
  roundRect(ctx, cardX, cardY, cardW, cardH, 80);
  ctx.fill();
  ctx.restore();

  // لون الـ QR: لون البراند لو غامق كفاية، غير كده أسود (عشان أي كاميرا تقراه)
  const qrDark = contrastRatio(primary, "#FFFFFF") >= 7 ? primary : ink;
  const qrSize = 980;
  const qrCanvas = document.createElement("canvas");
  await QRCode.toCanvas(qrCanvas, input.url, {
    errorCorrectionLevel: "H",
    margin: 0,
    width: qrSize,
    color: { dark: qrDark, light: "#FFFFFF" },
  });
  const qrX = (W - qrSize) / 2;
  const qrY = cardY + (cardH - qrSize) / 2;
  ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);

  // أيقونة صغيرة في نص الـ QR (مستوى تصحيح H بيسمح بكده)
  const badgeR = 90;
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(W / 2, qrY + qrSize / 2, badgeR + 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(W / 2, qrY + qrSize / 2, badgeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = readableTextOn(accent);
  ctx.font = `96px ${family}`;
  ctx.fillText(ICONS[theme.stampIcon] ?? "☕", W / 2, qrY + qrSize / 2 + 6);

  // الرسالة
  ctx.fillStyle = ink;
  ctx.font = `700 104px ${family}`;
  ctx.fillText("اعمل Scan واجمع نقطك ☕", W / 2, 2290, W - 160);
  ctx.fillStyle = muted;
  ctx.font = `400 52px ${family}`;
  ctx.fillText("افتح كاميرا الموبايل أو التطبيق ووجّهها على الكود", W / 2, 2395, W - 160);

  return canvas;
}

export async function downloadQrPosterPdf(input: QrPosterInput, fileName = "qr-poster.pdf") {
  const [{ jsPDF }, canvas] = await Promise.all([import("jspdf"), renderQrPoster(input)]);
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a5" });
  pdf.addImage(canvas.toDataURL("image/jpeg", 0.95), "JPEG", 0, 0, 148, 210);
  pdf.setProperties({ title: `${input.brandName} - ${input.branchName}` });
  pdf.save(fileName);
}
