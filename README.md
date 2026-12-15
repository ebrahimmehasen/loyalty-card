# Loyalty Card Platform

منصة Loyalty متعددة المحلات للكافيهات والمطاعم: كارت أختام رقمي، Scan لـ QR الفرع، طلب من المنيو بنقط ×2، وإشعارات قرب من الفرع.

- **Mobile (العميل):** Flutter
- **Web (الفرع + الأدمن):** Next.js + TypeScript + Tailwind
- **Backend:** Firebase (Auth, Firestore, Storage, Cloud Functions, FCM)

البلان الكامل: [docs/Loyalty-Card-Plan.md](docs/Loyalty-Card-Plan.md)

## الهيكل

```
apps/mobile               Flutter (Android + iOS)
apps/web                  Next.js (App Router) + Tailwind
functions                 Firebase Cloud Functions (TypeScript)
packages/design-tokens    tokens.json — مصدر نظام التصميم
scripts/gen-tokens.mjs    بيولّد توكنز الويب وFlutter
```

## التشغيل

```bash
npm run tokens            # بعد أي تعديل في tokens.json
npm --prefix apps/web install && npm run web:dev    # ثم افتح http://localhost:3000/design
cd apps/mobile && flutter pub get && flutter run    # بيفتح على شاشة نظام التصميم
npm --prefix functions install && npm run functions:build
npm install && npm run test:rules                   # تستات Security Rules على الـ Emulator
npm --prefix functions test                         # تستات الـ Cloud Functions
npm run emulators && npm run seed                   # Firebase محلي + داتا تجريبية (docs/firebase-setup.md)
```

> تستات الـ Rules محتاجة **Java 21 أو أحدث** (Firebase Emulator). لو `java -version` بيطلع نسخة أقدم، خلّي `JAVA_HOME` يشاور على JDK 21.
