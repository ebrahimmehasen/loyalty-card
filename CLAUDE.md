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
- الرفع الحقيقي (Firebase، Vercel، المتاجر، اللي لسه ناقص): `docs/launch-checklist.md`

## Git
- الريبو Public على GitHub. أي تغيير يتعمله commit ويترفع (push) على طول.

## هيكل الريبو
- `apps/mobile` → Flutter (العميل). الثيم في `lib/theme/` (`BrandTheme` ThemeExtension + `AppTheme.build`). شاشة نظام التصميم: `lib/debug/design_debug_screen.dart`.
- `apps/web` → Next.js 16 + Tailwind v4. اللوحة في `/dashboard` (Client-side: Firebase Auth بإيميل وباسورد للموظفين، `components/dashboard/`، وكل الـ layouts والصفحات `instant = false`). `BrandFrame` (السايدبار والـ Topbar واختيار الفرع `useCurrentBranch`) و`OrdersProvider` (طلبات الفرع Realtime + صوت التنبيه) بيلفّوا كل صفحات `/dashboard/brands/[brandId]/*`: الرئيسية، `orders`، `redeem`، `customers`، `menu`، `campaigns`، `branches`، `notifications` و`settings` (الأخيرتين للـ owner). الـ Hooks والأنواع في `components/dashboard/data.ts`. منطق شرايح الحملات `lib/segments.ts` لازم يفضل متطابق مع `functions/src/campaign/sendCampaign.ts`، وبداية اليوم بتوقيت القاهرة `lib/cairo.ts` مع `functions/src/lib/time.ts`. قوالب إشعار القرب في `lib/notification-templates.ts` لازم تفضل متطابقة مع `functions/src/nearby/onNearBranch.ts`. لوحة الأدمن (super_admin) في `/admin` (`components/admin/`): البراندات والفروع، `subscriptions`، `brands/[brandId]/design`، `customers`، `campaigns`. الأدمن بيدخل لوحة أي فرع بـ "افتح كأدمن" (بانر فوق). `AppFrame` (السايدبار والـ Topbar) مشترك بين `BrandFrame` و`AdminFrame`. حساب أيام الاشتراك `lib/subscription.ts` لازم يفضل متطابق مع `functions/src/admin/subscriptions.ts`. ثيم البراند: `BrandThemeProvider` بيحط CSS variables. صفحة نظام التصميم: `/design`. اقرأ `apps/web/AGENTS.md` قبل ما تكتب كود Next.
- `functions` → Cloud Functions (TypeScript, Node 22). **من غير Blaze:** نفس المنطق شغال من API الموقع على Vercel: `apps/web/src/app/api/fn/[name]` (بروتوكول Firebase callable، `functions/src/server.ts` فيه قايمة الـ callables) و`api/cron/[job]` (بيناديه `.github/workflows/cron.yml`). الويب بيستورد `functions/lib` (الـ `prebuild` بيعمل build للـ functions). مفيش Firestore triggers متصدّرة: اللوحة بتنادي `updateOrderStatus` و`sendCampaign`. أي callable جديد يتضاف في `server.ts` كمان. في التطبيق كل النداءات من `appCallable()` (الـ Release بيكلّم `Env.apiBase/api/fn/<name>`، والـ Debug الـ Functions emulator). تستات على الـ Emulator: `npm --prefix functions test`. داتا تجريبية: `npm run emulators` ثم `npm run seed`.
- `packages/design-tokens/tokens.json` → **المصدر الوحيد** للألوان والمسافات والـ Radius والظلال. بعد أي تعديل: `npm run tokens` (بيولّد `apps/web/src/styles/tokens.css` و`apps/mobile/lib/theme/tokens.g.dart`).
- أيقونة التطبيق (موبايل + ويب) بتتولّد من `scripts/gen-app-icon.mjs` بألوان `tokens.json`: `npm run icons`. لون خلفية أيقونة أندرويد مكتوب كمان في `apps/mobile/pubspec.yaml` (`adaptive_icon_background`). ⚠️ `flutter_launcher_icons` بيبوّظ `ios/Runner.xcodeproj/project.pbxproj` (`ASSETCATALOG_COMPILER_GENERATE_SWIFT_ASSET_SYMBOL_EXTENSIONS`): رجّعه بـ `git checkout`.
- `readableTextOn(color)` موجودة في `apps/web/src/lib/color.ts` و`apps/mobile/lib/theme/color_utils.dart` بنفس المنطق (WCAG). لازم يفضلوا متطابقين.

## الداتا والصلاحيات
- المرجع: `docs/data-model.md` (الحقول، مين يقرأ ومين يكتب) والأنواع في `functions/src/models.ts`.
- Custom Claims: `role`, `brandIds`, `branchIds` (الأخيرة لمدير الفرع).
- `qrToken` والاشتراك في `branchPrivate/{branchId}` مش في `branches` (العملاء بيقروا `branches`).
- أي تعديل في `firestore.rules` أو `storage.rules` لازم يتجرّب: `npm run test:rules` (محتاج Java 21+).

## Flutter (apps/mobile)
- **UI library:** `package:material_ui/material_ui.dart` مش `package:flutter/material.dart` (Material اتفصل عن Flutter، والمكتبات بقت بتستخدم `material_ui`). أي import جديد يبقى من `material_ui`.
- State: Riverpod 3. Routing: go_router في `lib/router.dart` (الـ redirect حسب `authStatusProvider`).
- النصوص في `lib/l10n/app_ar.arb` (الأساس) و`app_en.arb`. بعد التعديل: `flutter gen-l10n`.
- مشروع Firebase الحقيقي `loyalty-404legend` (`firebase_options.dart`، و`default` في `.firebaserc`). الـ Debug بيكلّم الـ Emulator (`demo-loyalty`) إلا لو `--dart-define=USE_EMULATORS=false`، والـ Release بيكلّم المشروع الحقيقي. التفاصيل: `docs/firebase-setup.md` و`docs/launch-checklist.md`.
- `PendingBranchTokenStore` بيحفظ qrToken لو العميل فتح رابط QR قبل الـ Login. الرئيسية بتاخده وتفتح `/stamp/:token`.
- مسار الـ Scan: `/s/:token` (App Link، بيتحوّل في الـ redirect) أو `/scan` (الكاميرا) ← `/stamp/:token` (`StampScreen`: لوكيشن ← `stampCard` ← أنيميشن أو شاشة خطأ).
- المحفظة: `features/wallet` (Firestore streams: `walletProvider`، `walletEntryProvider`، `historyProvider`). الكارت `ui/stamp_card_preview.dart` جوه `BrandScope` + `Hero` (`WalletCard`). مسارات: `/card/:cardId` و`/card/:cardId/redeem`.
- صرف المكافأة: `createRedeemCode` (العميل) و`redeemReward` (الكاشير، برومبت 8). التفاصيل في `docs/data-model.md`.
- الطلب: `features/order` (`cartProvider` سلة لفرع واحد، `menuProvider`، `orderProvider`، `openOrdersProvider`). مسارات: `/order` (اختيار الفرع، `?brand=`) ← `/order/:branchId` (المنيو) ← `/order/:branchId/cart` ← `/orders/:orderId` (التتبّع). `createOrder` بيحسب السعر، و`updateOrderStatus` (الموظف من اللوحة، أو العميل بيلغي) بيضيف نقطتين لما الطلب يتسلّم. محدش بيكتب في `orders` مباشرة. منطق مواعيد الفرع (`isOpenAt`) موجود في `functions/src/lib/time.ts` و`order_models.dart` بنفس الحالات ولازم يفضلوا متطابقين.
- الإشعارات: `core/push_service.dart` (FCM بالـ FID، بيتحفظ في `users.fcmTokens`). الضغط على إشعار طلب بيفتح `/orders/:id`.
- إشعارات القرب: `features/nearby` (`NearbyService` + `planRegions` + `nearbyGeofenceCallback` بيتنادى في الخلفية وبينادي `onNearBranch`). شاشة الشرح `/nearby` (إذن "Always" على خطوتين)، وبتظهر مرة واحدة أول ما العميل يبقى عنده كارت. التفاصيل في `docs/data-model.md`.
- مسح الحساب: `features/account` (القايمة ← "امسح حسابي" ← `deleteAccount`). سياسة الخصوصية والمسح على الويب `/privacy` و`/delete-account` ولازم يفضلوا مطابقين للي التطبيق بيجمعه فعلاً. التفاصيل في `docs/data-model.md`.
- الـ Functions في `europe-west1` (`appFunctions()` في `core/firebase_init.dart`). أكواد أخطاء `stampCard` في `details.code` ومتربوطة بـ `StampFailureCode`.
