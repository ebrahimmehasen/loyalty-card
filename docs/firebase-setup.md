# إعداد Firebase

## التطوير على الـ Emulator (الوضع الحالي)
التطبيق دلوقتي بيشتغل على **Firebase Emulator** بس، بمشروع وهمي `demo-loyalty`. مفيش رسايل SMS حقيقية.

```bash
# من جذر الريبو (محتاج Java 21+)
npm run emulators          # Auth + Firestore + Storage + Functions
npm run seed               # في terminal تاني: براندين وتلات فروع تجريبية
npm run web:dev            # صفحة الـ QR: http://localhost:3000/s/demo-downtown
cd apps/mobile && flutter run --dart-define=FAKE_LOCATION=30.0444,31.2357
```

- **الداتا التجريبية:** الـ `qrToken` لكل فرع هو نفس الـ id بتاعه: `demo-downtown` و`demo-zamalek` (كافيه البُن) و`demo-mint-maadi` (نعناع).
- **حسابات الموظفين التجريبية** (Emulator بس، `npm run seed` بيعملها): `owner@bunn.demo.test` (صاحب كافيه البُن)، `downtown@bunn.demo.test` (مدير وسط البلد)، `admin@demo.test` (super_admin). الباسورد مكتوب في `functions/scripts/seed-emulator.mjs`.
- **`FAKE_LOCATION`:** بيخلّي التطبيق يعتبر إنك واقف في المكان ده بدل الـ GPS. بيشتغل في الـ Debug أو على الـ Emulator بس. `30.0444,31.2357` هو فرع وسط البلد. أي مكان تاني هيطلّع "لازم تكون جوه الفرع".
- **لو الـ Functions مطلّعة `Failed to load function definition ... fetch failed`:** ده timeout في أول تشغيل. شغّل تاني بعد ما تحط `FUNCTIONS_DISCOVERY_TIMEOUT=60` في الـ environment.

- كود الـ OTP مش بيتبعت SMS. بتلاقيه في Emulator UI (http://localhost:4000/auth) أو:
  `curl http://localhost:9099/emulator/v1/projects/demo-loyalty/verificationCodes`
- على Android Emulator التطبيق بيوصل للكمبيوتر على `10.0.2.2` أوتوماتيك.
- على موبايل حقيقي على نفس الشبكة: `flutter run --dart-define=EMULATOR_HOST=192.168.x.x`

## لما نجهّز مشروع Firebase حقيقي
> الترتيب الكامل للرفع (المشروع، الـ deploy، أول أدمن، App Hosting، المتاجر) في [launch-checklist.md](launch-checklist.md). الجزء ده فيه تفاصيل كل خدمة.

1. اعمل مشروع في [Firebase Console](https://console.firebase.google.com) وفعّل:
   - Authentication → Sign-in method → **Phone** (العملاء) و**Email/Password** (موظفين اللوحة)
   - Firestore، Storage
2. حط الـ project id في `.firebaserc`.
3. من `apps/mobile`:
   ```bash
   dart pub global activate flutterfire_cli
   flutterfire configure --project=<project-id> --platforms=android,ios
   ```
   ده بيبدّل `lib/firebase_options.dart` (وبعدها غيّر `isPlaceholder` لـ `false` لو لسه موجود) ويضيف `google-services.json` و`GoogleService-Info.plist`.
4. **Android:** ضيف بصمات SHA-1 وSHA-256 للتطبيق في إعدادات المشروع (لازمة للـ Phone Auth وPlay Integrity):
   `cd android && ./gradlew signingReport`
5. **iOS:** ارفع APNs Auth Key في Project Settings → Cloud Messaging، وضيف `REVERSED_CLIENT_ID` من `GoogleService-Info.plist` كـ URL Scheme في Xcode (للـ reCAPTCHA fallback).
6. للتجربة من غير SMS حقيقي: Authentication → Phone → **Phone numbers for testing**.
7. شغّل على المشروع الحقيقي: `flutter run --dart-define=USE_EMULATORS=false`
8. ارفع القواعد والـ Functions والـ Indexes: `npx firebase deploy --only firestore,storage,functions`
9. **إشعارات الطلبات (FCM):**
   - بتشتغل بالـ Installation ID (FID) مش بالـ token القديم: مفعّلة في `AndroidManifest.xml` (`firebase_messaging_installation_id_enabled`) و`Info.plist` (`FirebaseMessagingInstallationIdEnabled`).
   - **iOS:** فعّل Push Notifications وBackground Modes → Remote notifications في Xcode (`aps-environment` في `Runner.entitlements` على `development`، والـ Release بياخد production من الـ signing)، وارفع APNs Auth Key (خطوة 5).
   - **Android:** قناة `orders` بتتعمل في `MainActivity.kt`، وإذن `POST_NOTIFICATIONS` (Android 13+) بيتطلب بعد أول طلب.
   - الـ Emulator مش بيبعت إشعارات حقيقية: الـ trigger بيشتغل والإرسال بيفشل بهدوء من غير ما يأثر على النقط.
10. **إشعارات القرب (Geofencing، مكتبة `native_geofence`):**
    - **Android:** إذن `ACCESS_BACKGROUND_LOCATION` محتاج **تصريح في Play Console** (Policy → App content → Location permissions) مع فيديو قصير بيشرح الميزة، وإلا التطبيق هيترفض. قناة `nearby` بتتعمل في `MainActivity.kt`. الـ Geofences بترجع بعد إعادة تشغيل الموبايل (`RECEIVE_BOOT_COMPLETED`).
    - **iOS:** نص `NSLocationAlwaysAndWhenInUseUsageDescription` في `Info.plist`. مش محتاجين Background Mode للـ location (الـ region monitoring بيصحّي التطبيق لوحده). المشروع بيستخدم Swift Package Manager (مفيش Podfile)، و`permission_handler` بيحدد الأذونات من مفاتيح `Info.plist`. أول build على آيفون حقيقي: اتأكد إن طلب "Always" بيظهر بعد "While Using".
    - iOS بيسمح بـ 20 منطقة بس: التطبيق بيسجّل أقرب 19 فرع + دايرة تحديث.
    - الـ Geofencing ما بيشتغلش على الويب ولا على المحاكي من غير ما تحدد مكان وهمي (Android Emulator: Extended controls → Location؛ iOS Simulator: Features → Location).
11. **لوحة الويب (برومبت 8):**
    - على App Hosting إعدادات Firebase بتوصل لوحدها (`apphosting.yaml` + `next.config.ts`). للتشغيل محلياً على المشروع الحقيقي: في `apps/web/.env.local` حط `NEXT_PUBLIC_USE_EMULATORS=false` وبيانات المشروع من Project Settings → Your apps → Web (`NEXT_PUBLIC_FIREBASE_API_KEY`، `..._AUTH_DOMAIN`، `..._PROJECT_ID`، `..._APP_ID`، `..._STORAGE_BUCKET`). الملف ده مايترفعش على GitHub.
    - **صور المنيو:** اللوحة بترفع على Storage من الدومين بتاعها. لو الصورة مابتظهرش أو الرفع بيفشل بـ CORS، اعمل `cors.json` فيه دومين اللوحة وطبّقه بـ `gsutil cors set cors.json gs://<bucket>`.
    - **Scanner صرف المكافأة:** المتصفح مش بيفتح الكاميرا غير على **HTTPS** (أو `localhost`). Firebase Hosting / Vercel بيدّوا HTTPS لوحدهم. لو الكاشير عنده قارئ باركود USB، بيكتب الكود في الخانة اللي تحت الكاميرا ويدوس Enter.
    - **إشعارات العروض:** قناة `offers` ("العروض") بتتعمل في `MainActivity.kt`. البراند يبعت حملتين في اليوم بالكتير.
    - حسابات الموظفين: بتتعمل من لوحة الأدمن (`/admin`). أول super_admin بس لازم يتعمل بإيدك بالـ Admin SDK (`setCustomUserClaims(uid, { role: "super_admin" })`) زي `functions/scripts/seed-emulator.mjs`.
12. **لوحة الأدمن (برومبت 9):**
    - **Cloud Scheduler:** `subscriptionsDaily` (9 الصبح القاهرة) و`dispatchScheduledCampaigns` (كل 5 دقايق) بيشتغلوا لوحدهم بعد الـ deploy، بس المشروع لازم يبقى على **Blaze plan**. على الـ Emulator مش بيشتغلوا (مفيش Pub/Sub)، فالتستات بتنادي المنطق مباشرة.
    - **إيميلات الاشتراك:** الـ Functions بتكتب في collection اسمها `mail`. سطّب إضافة **Trigger Email from Firestore** (`firebase ext:install firebase/firestore-send-email`) واختار `mail` كـ collection وحط بيانات SMTP. من غيرها التنبيهات بتظهر في اللوحة بس.
    - **لينكات تعيين الباسورد** للموظفين بتفتح صفحة Firebase الافتراضية. ممكن تغيّر شكلها أو الدومين من Authentication → Templates.

## روابط الـ QR (App Links / Universal Links)
الـ QR فيه `https://{الدومين}/s/{qrToken}`. لو التطبيق متسطّب الرابط بيفتحه على طول، ولو لأ بيفتح صفحة الويب اللي فيها زراير التحميل.
الدومين في الكود `loyalty.404legend.space`. لو غيّرته، غيّره في الأماكن دي (والقائمة الكاملة في [launch-checklist.md](launch-checklist.md) خطوة 6):

| فين | إيه |
|---|---|
| `apps/web` (env) | `NEXT_PUBLIC_APP_DOMAIN`، و`ANDROID_SHA256_CERT_FINGERPRINTS` (من `./gradlew signingReport` أو Play Console)، و`APPLE_TEAM_ID` |
| Android | `appLinkHost=your.domain` في `apps/mobile/android/gradle.properties` |
| iOS | `APP_LINK_HOST` في `ios/Flutter/Debug.xcconfig` و`Release.xcconfig`، وفعّل **Associated Domains** للـ App ID في Apple Developer |
| المتاجر | `NEXT_PUBLIC_PLAY_STORE_URL` و`NEXT_PUBLIC_APP_STORE_URL` |

الويب بيقدّم الملفين اللي أندرويد وiOS بيتأكدوا منهم: `/.well-known/assetlinks.json` و`/.well-known/apple-app-site-association`. كل القيم موجودة في `apps/web/.env.example`.

