// إعدادات Firebase للمشروع الحقيقي loyalty-404legend (من `firebase apps:sdkconfig`).
// القيم دي مش سر: Firebase بيحمي الداتا بالـ Security Rules مش بالمفتاح ده.
// لو عملت التطبيقات من جديد: firebase apps:sdkconfig ANDROID|IOS --project loyalty-404legend
// ignore_for_file: type=lint

import 'package:firebase_core/firebase_core.dart' show FirebaseOptions;
import 'package:flutter/foundation.dart' show defaultTargetPlatform, kIsWeb, TargetPlatform;

class DefaultFirebaseOptions {
  static FirebaseOptions get currentPlatform {
    if (kIsWeb) return web;
    switch (defaultTargetPlatform) {
      case TargetPlatform.android:
        return android;
      case TargetPlatform.iOS:
        return ios;
      default:
        throw UnsupportedError('التطبيق شغال على Android وiOS بس');
    }
  }

  static const FirebaseOptions android = FirebaseOptions(
    apiKey: 'AIzaSyCyTQOnUW_0dkAKR8KW4yYWUaVVZTTVTWk',
    appId: '1:287612274513:android:b5f57bfe6aa6617a42f570',
    messagingSenderId: '287612274513',
    projectId: 'loyalty-404legend',
    storageBucket: 'loyalty-404legend.firebasestorage.app',
  );

  static const FirebaseOptions ios = FirebaseOptions(
    apiKey: 'AIzaSyDEnFq17VcZdUd5YX1OgS-ehe9DIwZAE7c',
    appId: '1:287612274513:ios:78053f68d74941b642f570',
    messagingSenderId: '287612274513',
    projectId: 'loyalty-404legend',
    storageBucket: 'loyalty-404legend.firebasestorage.app',
    iosBundleId: 'com.loyaltycard.loyaltyCard',
  );

  /// للتجربة في المتصفح بس (flutter run -d chrome)
  static const FirebaseOptions web = FirebaseOptions(
    apiKey: 'AIzaSyBpLBT5omlhrldlQPLsHtbdEEYV3NMEVug',
    appId: '1:287612274513:web:187aa854e35a53a442f570',
    messagingSenderId: '287612274513',
    projectId: 'loyalty-404legend',
    authDomain: 'loyalty-404legend.firebaseapp.com',
    storageBucket: 'loyalty-404legend.firebasestorage.app',
  );

  /// على الـ Emulator: نفس مشروع demo-loyalty اللي `npm run emulators` و`npm run seed` بيستخدموه
  static const FirebaseOptions emulator = FirebaseOptions(
    apiKey: 'demo-api-key',
    appId: '1:000000000000:android:0000000000000000000000',
    messagingSenderId: '000000000000',
    projectId: 'demo-loyalty',
    storageBucket: 'demo-loyalty.appspot.com',
  );

  /// كان true قبل ما المشروع الحقيقي يتعمل (كان بيجبر التطبيق على الـ Emulator)
  static const bool isPlaceholder = false;
}
