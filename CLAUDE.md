# Loyalty Card Platform

## الفكرة
منصة Loyalty متعددة المحلات (Multi-tenant). كل "مكان" (Brand: كافيه أو مطعم) له فرع أو أكتر.
العميل بيعمل Scan لـ QR الفرع → يعمل Login (أول مرة) → الكارت بتاعه يتعلّم عليه.
العميل كمان يقدر يطلب من المنيو في التطبيق ويكسب نقطتين بدل نقطة.
لما العميل يقرب من أي فرع، يوصله إشعار.

## الأطراف (Roles)
- customer: العميل (تطبيق Flutter)
- branch_manager: مدير الفرع (لوحة ويب)، بيشوف فرعه بس
- brand_owner: صاحب المكان، بيشوف كل فروع البراند بتاعه
- super_admin: مدير السيستم، بيشوف كل حاجة ويعدّل أي حاجة

## الستاك
- Mobile (العميل): Flutter (Android + iOS)
- Web (الفرع + الأدمن + صفحة الـ QR): Next.js (App Router) + TypeScript + Tailwind
- Backend: Firebase
  - Auth: Phone (OTP)
  - Firestore: الداتا
  - Storage: صور العملاء، لوجوهات، صور المنيو
  - Cloud Functions (TypeScript): أي منطق فيه نقط أو فلوس أو تحقق. **ممنوع** العميل يكتب النقط بنفسه من التطبيق.
  - FCM: الإشعارات
  - Cloud Scheduler: تنبيهات الاشتراكات

## قواعد ثابتة
- الواجهة كلها RTL وعربي أولاً، والإنجليزي كلغة تانية.
- كل منطق النقط والمكافآت جوه Cloud Functions، وFirestore Security Rules بتمنع الكتابة المباشرة.
- الكارت تابع للبراند مش للفرع: العميل يجمع نقط من أي فرع في نفس البراند.
- كل براند ليه Theme خاص (ألوان + لوجو + شكل الكارت) بيتطبق في التطبيق واللوحة.
- التصميم أولوية: أي شاشة لازم تبقى نظيفة ومتناسقة ومتجاوبة قبل ما نعتبرها خلصت.

## مرجع
- البلان الكامل (نظام التصميم، إشعارات القرب، البرومبتات بالترتيب): `docs/Loyalty-Card-Plan.md`

## Git
- الريبو Public على GitHub. أي تغيير يتعمله commit ويترفع (push) على طول.

## هيكل الريبو
- `apps/mobile` → Flutter (العميل). الثيم في `lib/theme/` (`BrandTheme` ThemeExtension + `AppTheme.build`). شاشة نظام التصميم: `lib/debug/design_debug_screen.dart`.
- `apps/web` → Next.js 16 + Tailwind v4. ثيم البراند: `BrandThemeProvider` بيحط CSS variables. صفحة نظام التصميم: `/design`. اقرأ `apps/web/AGENTS.md` قبل ما تكتب كود Next.
- `functions` → Cloud Functions (TypeScript, Node 22).
- `packages/design-tokens/tokens.json` → **المصدر الوحيد** للألوان والمسافات والـ Radius والظلال. بعد أي تعديل: `npm run tokens` (بيولّد `apps/web/src/styles/tokens.css` و`apps/mobile/lib/theme/tokens.g.dart`).
- `readableTextOn(color)` موجودة في `apps/web/src/lib/color.ts` و`apps/mobile/lib/theme/color_utils.dart` بنفس المنطق (WCAG). لازم يفضلوا متطابقين.

## الداتا والصلاحيات
- المرجع: `docs/data-model.md` (الحقول، مين يقرأ ومين يكتب) والأنواع في `functions/src/models.ts`.
- Custom Claims: `role`, `brandIds`, `branchIds` (الأخيرة لمدير الفرع).
- `qrToken` والاشتراك في `branchPrivate/{branchId}` مش في `branches` (العملاء بيقروا `branches`).
- أي تعديل في `firestore.rules` أو `storage.rules` لازم يتجرّب: `npm run test:rules` (محتاج Java 21+).
