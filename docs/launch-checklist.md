# قائمة الرفع الحقيقي

الخطوات بالترتيب عشان المنصة تشتغل على مشروع Firebase حقيقي وتنزل على المتاجر.
الخطوات اللي عليها ✅ اتعملت في الكود. الباقي محتاج حسابك أو قرار منك.

> التفاصيل التقنية لكل خدمة (FCM، Geofencing، Storage CORS…) في [firebase-setup.md](firebase-setup.md).

---

## 0) قبل ما تبدأ: حاجات لازم تبقى جاهزة

| الحاجة | ليه | الحالة |
|---|---|---|
| حساب Google لمشروع Firebase | كل الـ Backend | ✅ |
| ~~كارت بنكي لخطة **Blaze**~~ | مش لازم دلوقتي: منطق السيرفر شغال من الموقع على Vercel (خطوة 5). لسه لازم للصور (Storage) ولأكتر من 10 SMS في اليوم | ⬜ |
| **دومين** | روابط الـ QR واللوحة: `loyalty.404legend.space` | ✅ |
| حساب **Google Play Console** (25 دولار مرة واحدة) | رفع أندرويد | ⬜ |
| حساب **Apple Developer** (99 دولار في السنة) + جهاز Mac | رفع iOS | ⬜ |
| موبايل أندرويد حقيقي (وآيفون لو متاح) | تجربة الكاميرا والـ GPS والإشعارات وإشعارات القرب | ⬜ |

## 1) القرارات الثابتة (✅ اتحددت)

- ✅ **اسم التطبيق على الموبايل:** `Loyalty Card` (Android: `AndroidManifest.xml`، iOS: `Info.plist`). جوه التطبيق النصوص لسه عربي أولاً.
- ✅ **الـ Package ID** (مايتغيّرش بعد أول رفع): Android `com.loyaltycard.loyalty_card`، iOS `com.loyaltycard.loyaltyCard`.
- ✅ **استضافة الويب + منطق السيرفر:** Vercel (مشروع `loyalty-card`، Root `apps/web`). `apphosting.yaml` لسه موجود لو اتنقلنا لـ Firebase App Hosting بعد Blaze.
- ✅ **الدومين:** `loyalty.404legend.space` (Subdomain من `404legend.space`). اتحط في كل الأماكن اللي في خطوة 6.

## 2) مشروع Firebase — `loyalty-404legend`

[Console](https://console.firebase.google.com/project/loyalty-404legend/overview)

1. ✅ المشروع `loyalty-404legend` (اسمه Loyalty Card)، من غير Google Analytics. وهو الـ `default` في `.firebaserc`.
2. ✅ التطبيقات: Android `com.loyaltycard.loyalty_card`، iOS `com.loyaltycard.loyaltyCard`، وWeb. إعداداتهم في `apps/mobile/lib/firebase_options.dart`.
3. ✅ **Firestore** في `europe-west1` (جنب الـ Functions)، والقواعد والـ Indexes اترفعوا.
4. ✅ **Authentication:** Email/Password (الموظفين) وPhone (العملاء).
   - ⚠️ من غير Billing، الـ SMS حدّه **10 رسايل في اليوم**.
   - ⬜ Settings ← Authorized domains: ضيف `loyalty.404legend.space` بعد ما الدومين يشتغل.
   - ⬜ قبل تجربة رقم حقيقي على أندرويد: ضيف بصمة SHA-1 و SHA-256 للتطبيق (خطوة 7) وإلا الـ SMS هيفشل.
5. ⬜ (اختياري لحد دلوقتي) **Blaze** + **Budget alert**. من غيرها كل حاجة شغالة **ماعدا:**
   - **Storage:** صور العملاء والمنيو ولوجوهات البراندات. الرفع هيفشل لحد ما Storage يتفعّل (Blaze ← Storage ← Get started ← `europe-west1`). مسح الحساب بيتخطّى الصور لو مفيش Storage.
   - **SMS:** 10 في اليوم بس.

## 3) الـ Backend (القواعد)

```powershell
node node_modules/firebase-tools/lib/bin/firebase.js deploy --only firestore --project loyalty-404legend
```

ده بيرفع `firestore.rules` و`firestore.indexes.json`. ✅ اتعمل. أي تعديل في القواعد يترفع بنفس الأمر.

منطق السيرفر (النقط والطلبات والمكافآت والحملات) مش Cloud Functions دلوقتي: شغال من الموقع على Vercel (خطوة 5)، فمش محتاج deploy لوحده. لو اتنقلنا لـ Blaze بعدين: `npm run deploy:backend` بيرفع نفس الكود كـ Cloud Functions.

## 4) أول حساب أدمن

```powershell
gcloud auth application-default login
npm run make-admin -- --project loyalty-404legend --email you@example.com --name "اسمك"
```

بيطبع لينك تعيين الباسورد. بعدها ادخل على `/dashboard` ← هيحوّلك على `/admin`، ومن هناك تعمل البراندات والفروع والموظفين.

> `gcloud` جزء من [Google Cloud CLI](https://cloud.google.com/sdk/docs/install). بديل: Service account key ← `GOOGLE_APPLICATION_CREDENTIALS`، بس **ماترفعوش على GitHub أبداً**.

## 5) الموقع + منطق السيرفر (Vercel)

✅ مشروع Vercel اسمه `loyalty-card`، مربوط بريبو GitHub، **Root directory: `apps/web`**، Node 24. أي push على `main` بيعمل deploy أوتوماتيك. الرابط لحد ما الدومين يشتغل: https://loyalty-card-azure-nine.vercel.app

> ⚠️ خطة Vercel المجانية (Hobby) شروطها للاستخدام غير التجاري. لما المحلات تبدأ تدفع، حوّل لـ Pro (20 دولار في الشهر) أو ارجع لـ Firebase بعد Blaze.

- **منطق السيرفر:** `apps/web/src/app/api/fn/[name]` بينادي نفس كود `functions/src` (بروتوكول Firebase callable)، فالتطبيق واللوحة بينادوه بـ `httpsCallableFromURL`.
- **المهام المجدولة:** `.github/workflows/cron.yml` (GitHub Actions) بينادي `/api/cron/dispatch-campaigns` كل 5 دقايق و`/api/cron/subscriptions` كل يوم.
  - ✅ `CRON_SECRET` في Vercel وفي GitHub Secrets (نفس القيمة، عشوائية).
  - ✅ GitHub Secret `APP_URL` = `https://loyalty-card-azure-nine.vercel.app` (اتجرّب: فحص الاشتراكات اشتغل من GitHub Actions). ⬜ غيّره لـ `https://loyalty.404legend.space` بعد ما الدومين يشتغل.
- **متغيّرات البيئة في Vercel:** ✅ إعدادات Firebase بتاعة الويب، و`FIREBASE_PROJECT_ID`، والدومين، ولينكات المتاجر.
  - ✅ `FIREBASE_SERVICE_ACCOUNT` (Sensitive): مفتاح `firebase-adminsdk-fbsvc@loyalty-404legend.iam.gserviceaccount.com`. **في Vercel بس، عمره ما يترفع على GitHub.** لو اتسرّب: Google Cloud ← IAM ← Service accounts ← Keys ← امسحه واعمل واحد جديد.
  - ⬜ `NEXT_PUBLIC_SUPPORT_EMAIL` و`NEXT_PUBLIC_OPERATOR_NAME` (لسه placeholders)، و`ANDROID_SHA256_CERT_FINGERPRINTS` و`APPLE_TEAM_ID` (خطوة 7). أي تعديل محتاج Redeploy.
- **الدومين `loyalty.404legend.space`:** ✅ متضاف في Vercel. ⬜ الـ DNS بتاع `404legend.space` على **Cloudflare**، فضيف هناك (DNS ← Add record):
  | Type | Name | Content | Proxy |
  |---|---|---|---|
  | `CNAME` | `loyalty` | `96791f4b1a7815a7.vercel-dns-017.com` | **DNS only** (السحابة رمادي) |
  | `TXT` | `_vercel` | `vc-domain-verify=loyalty.404legend.space,6c81963060ee2564e8ee` | — |

  ماتلمسش سجلات الـ Subdomains التانية. لو Vercel غيّر القيم، خدها من Vercel ← Project ← Settings ← Domains.
- **التطبيق:** الـ Release بيكلّم `https://loyalty.404legend.space/api/fn/...`. لحد ما الدومين يشتغل: `--dart-define=API_BASE=https://<project>.vercel.app`.

تأكد بعد النشر:
- `https://<domain>/dashboard` بيفتح صفحة الدخول.
- `https://<domain>/s/<qrToken>` لفرع حقيقي بتطلع صفحة البراند.
- `https://<domain>/.well-known/assetlinks.json` و`/.well-known/apple-app-site-association` بيرجّعوا JSON.

## 6) الدومين في التطبيق

الدومين `loyalty.404legend.space` موجود في الأماكن دي. لو غيّرته، غيّره فيهم كلهم:
1. `apps/mobile/android/app/build.gradle.kts` (الافتراضي بتاع `appLinkHost`).
2. `apps/mobile/ios/Flutter/Debug.xcconfig` و`Release.xcconfig` (`APP_LINK_HOST`).
3. `apps/web/apphosting.yaml` (`NEXT_PUBLIC_APP_DOMAIN`).
4. `apps/web/.env.example` (للتطوير بس).
5. `apps/mobile/lib/core/env.dart` (`appDomain`: لينك سياسة الخصوصية جوه التطبيق).

> بوسترات الـ QR بتتولّد من `NEXT_PUBLIC_APP_DOMAIN`. **اطبعها بعد** ما الدومين يتحط، وإلا الـ QR هيشاور على دومين غلط.

## 7) التطبيق

### Firebase في التطبيق
✅ `lib/firebase_options.dart` فيه إعدادات `loyalty-404legend` (Android وiOS وWeb).
- **Release build:** بيكلّم المشروع الحقيقي.
- **Debug:** بيكلّم الـ Emulator (`demo-loyalty`) زي الأول. عشان تجرّب Debug على المشروع الحقيقي: `flutter run --dart-define=USE_EMULATORS=false`.

### توقيع أندرويد (✅ الإعداد جاهز)
```powershell
keytool -genkey -v -keystore $env:USERPROFILE\loyalty-upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload
```
اعمل `apps/mobile/android/key.properties` (مش بيترفع على GitHub):
```properties
storePassword=<الباسورد>
keyPassword=<الباسورد>
keyAlias=upload
storeFile=C:\\Users\\<you>\\loyalty-upload.jks
```
- **احفظ ملف الـ `.jks` والباسورد في مكان آمن برّه الجهاز.** لو ضاعوا مش هتعرف تحدّث التطبيق إلا بطلب لجوجل.
- من غير `key.properties` الـ Release بيتوقّع بمفتاح الـ debug، وده للتجربة بس.

```powershell
flutter build appbundle
```
الملف بيطلع في `build/app/outputs/bundle/release/app-release.aab` وده اللي بيترفع على Play Console.

### البصمات (SHA)
- **Phone Auth:** ضيف SHA-1 وSHA-256 في Firebase ← Project settings ← Android app، **للمفتاحين**: مفتاح الـ upload (من `keytool -list -v -keystore ...`) ومفتاح **App signing** بتاع جوجل (Play Console ← App integrity).
- **App Links:** بصمة SHA-256 بتاعة App signing ← `ANDROID_SHA256_CERT_FINGERPRINTS` في `apphosting.yaml`.

### iOS (محتاج Mac)
- Xcode ← Signing & Capabilities: اختار الـ Team. Push Notifications وAssociated Domains (`applinks:<domain>`) متفعّلين في `Runner.entitlements`.
- ارفع **APNs Auth Key** في Firebase ← Cloud Messaging.
- Team ID ← `APPLE_TEAM_ID` في `apphosting.yaml`.
- `flutter build ipa` وارفعه من Xcode Organizer أو Transporter.

## 8) الإيميلات (تنبيهات الاشتراك)

```powershell
npx firebase ext:install firebase/firestore-send-email
```
اختار collection اسمها `mail` وحط بيانات SMTP (Gmail App Password، أو SendGrid، أو Brevo). من غيرها التنبيهات بتظهر في لوحة الأدمن بس.

## 9) متطلبات المتاجر

- ✅ **مسح الحساب من جوه التطبيق:** القايمة (⋮) ← "امسح حسابي" (Function `deleteAccount`). ولينك الويب اللي Google Play بيطلبه: `https://<الدومين>/delete-account`.
- ✅ **سياسة الخصوصية:** `https://<الدومين>/privacy` (عربي وإنجليزي)، ولينكها في شاشة الدخول وفي قايمة التطبيق. حطها في Play Console وApp Store Connect.
  - ⬜ **قبل الرفع:** غيّر `NEXT_PUBLIC_SUPPORT_EMAIL` (إيميل حقيقي بتتابعه، عليه بتيجي طلبات المسح) و`NEXT_PUBLIC_OPERATOR_NAME` (اسمك أو اسم شركتك) في `apps/web/apphosting.yaml`.
  - ⬜ لو غيّرت حاجة في البيانات اللي التطبيق بيجمعها، حدّث `apps/web/src/app/privacy/page.tsx` وتاريخها.
  - ✅ طلبات المسح اللي بتيجي بالإيميل (لازم خلال 30 يوم): اتأكد إن الإيميل جاي من صاحب الرقم (مثلاً اتصل بيه)، وبعدين:
    ```powershell
    npm run delete-customer -- --project <project-id> --phone 01012345678
    ```
    بيعرض العميل وكروته بس. لو هو الصح زوّد `--yes` عشان يتمسح فعلاً (نفس منطق زرار التطبيق). محتاج `gcloud auth application-default login` مرة واحدة زي `make-admin`.
- ✅ **أيقونة التطبيق:** كوباية جوه ختم (أندرويد Adaptive + Themed، وiOS، والويب). لتعديلها: `scripts/gen-app-icon.mjs` ← `npm run icons`. صورة 512×512 لـ Play Console موجودة في `apps/mobile/assets/icon/icon.png` (صغّرها).
- ⬜ **Play Console ← Data safety** و**App Store ← Privacy nutrition labels**: البيانات اللي بنجمعها (الموبايل، الاسم، الصورة، اللوكيشن، سجل الزيارات).
- ⬜ **تصريح Background location** في Play Console مع فيديو قصير (التفاصيل في [firebase-setup.md](firebase-setup.md)).
- ⬜ **حساب تجربة للمراجعين:** رقم موبايل تجريبي في Authentication ← Phone ← Phone numbers for testing، واكتبه في ملاحظات المراجعة.

## 10) التجربة قبل الإطلاق

على موبايل حقيقي ومشروع حقيقي، الدورة الكاملة:
1. Login برقم حقيقي (SMS) وإكمال البيانات بصورة.
2. Scan لبوستر QR مطبوع من جوه الفرع ← ختم. ومن برّه الفرع ← رسالة "إنت بعيد".
3. طلب من المنيو ← اللوحة تسمع الصوت ← "اتسلّم" ← نقطتين + إشعار.
4. الوصول لـ 10 أختام ← QR الصرف ← الكاشير يعمل Scan من اللوحة على HTTPS.
5. إشعار القرب: اقفل التطبيق وامشي ناحية الفرع.
6. إعلان من الأدمن بصورة ولينك ← الضغط عليه ← "اتفتح" يزيد.
7. اشتراك قرّب يخلص ← إيميل صاحب البراند.

## 11) بعد الإطلاق

- **Firebase ← Usage and billing:** راقب الاستهلاك أول أسبوع.
- **Functions ← Logs:** أي `error` في `stampCard` أو `createOrder`.
- **Crashlytics** (اختياري): للأعطال في التطبيق.
- **App Check** (يُنصح بيه): بيمنع إن حد ينادي الـ Functions من برّه التطبيق. محتاج Play Integrity وApp Attest وتفعيل في الكود.
- **Backups:** Firestore ← Disaster recovery ← فعّل Point-in-time recovery أو Scheduled backups.
