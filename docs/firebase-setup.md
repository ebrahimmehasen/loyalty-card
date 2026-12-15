# إعداد Firebase

## التطوير على الـ Emulator (الوضع الحالي)
التطبيق دلوقتي بيشتغل على **Firebase Emulator** بس، بمشروع وهمي `demo-loyalty`. مفيش رسايل SMS حقيقية.

```bash
# من جذر الريبو (محتاج Java 21+)
npx firebase emulators:start --only auth,firestore,storage --project demo-loyalty
# في terminal تاني
cd apps/mobile && flutter run
```

- كود الـ OTP مش بيتبعت SMS. بتلاقيه في Emulator UI (http://localhost:4000/auth) أو:
  `curl http://localhost:9099/emulator/v1/projects/demo-loyalty/verificationCodes`
- على Android Emulator التطبيق بيوصل للكمبيوتر على `10.0.2.2` أوتوماتيك.
- على موبايل حقيقي على نفس الشبكة: `flutter run --dart-define=EMULATOR_HOST=192.168.x.x`

## لما نجهّز مشروع Firebase حقيقي
1. اعمل مشروع في [Firebase Console](https://console.firebase.google.com) وفعّل:
   - Authentication → Sign-in method → **Phone**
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
8. ارفع القواعد: `npx firebase deploy --only firestore:rules,storage`
