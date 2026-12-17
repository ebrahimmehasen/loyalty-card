import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_storage/firebase_storage.dart';
import 'package:flutter/foundation.dart';

import '../firebase_options.dart';
import 'env.dart';

/// نفس الـ region اللي في functions/src/index.ts
const functionsRegion = 'europe-west1';
FirebaseFunctions appFunctions() => FirebaseFunctions.instanceFor(region: functionsRegion);

/// كل نداءات السيرفر بتعدّي من هنا. على الـ Emulator: Cloud Functions emulator زي الأول.
/// على المشروع الحقيقي: API الموقع (`/api/fn/<name>`) بنفس البروتوكول ونفس أكواد الأخطاء،
/// عشان المشروع شغال من غير Blaze (Cloud Functions محتاجة Blaze).
typedef CallableFactory = HttpsCallable Function(String name, {HttpsCallableOptions? options});

HttpsCallable appCallable(String name, {HttpsCallableOptions? options}) {
  final opts = options ?? HttpsCallableOptions();
  if (Env.useEmulators) return appFunctions().httpsCallable(name, options: opts);
  return appFunctions().httpsCallableFromUrl('${Env.apiBase}/api/fn/$name', options: opts);
}

/// بيشغّل Firebase، ولو في وضع التطوير بيوصّله بالـ Emulators
/// (البورتات نفسها اللي في firebase.json).
Future<void> initFirebase() async {
  if (!Env.useEmulators) {
    await Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform);
    return;
  }
  // على الـ Emulator لازم نفس الـ project id بتاع الداتا التجريبية (demo-loyalty)
  await Firebase.initializeApp(options: DefaultFirebaseOptions.emulator);

  final host = Env.emulatorHost;
  await FirebaseAuth.instance.useAuthEmulator(host, 9099);
  FirebaseFirestore.instance.useFirestoreEmulator(host, 8080);
  await FirebaseStorage.instance.useStorageEmulator(host, 9199);
  appFunctions().useFunctionsEmulator(host, 5001);
  if (kIsWeb) {
    // الـ Emulator مش محتاج reCAPTCHA حقيقي
    await FirebaseAuth.instance.setSettings(appVerificationDisabledForTesting: true);
  }
  debugPrint('🔥 Firebase emulators @ $host');
}
