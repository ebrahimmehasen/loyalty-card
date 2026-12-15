// ⚠️ ملف مؤقت للتطوير على الـ Emulator بس.
// لما مشروع Firebase الحقيقي يتعمل، شغّل من apps/mobile:
//   dart pub global activate flutterfire_cli
//   flutterfire configure --project=<project-id> --platforms=android,ios
// والملف ده هيتبدّل أوتوماتيك بالقيم الحقيقية.
// ignore_for_file: type=lint

import 'package:firebase_core/firebase_core.dart' show FirebaseOptions;

class DefaultFirebaseOptions {
  /// قيم وهمية لمشروع demo-loyalty (الـ Emulator بيقبل أي قيم).
  static const FirebaseOptions currentPlatform = FirebaseOptions(
    apiKey: 'demo-api-key',
    appId: '1:000000000000:android:0000000000000000000000',
    messagingSenderId: '000000000000',
    projectId: 'demo-loyalty',
    storageBucket: 'demo-loyalty.appspot.com',
  );

  /// true لحد ما flutterfire configure يتشغّل.
  static const bool isPlaceholder = true;
}
