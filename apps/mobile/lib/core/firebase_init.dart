import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_storage/firebase_storage.dart';
import 'package:flutter/foundation.dart';

import '../firebase_options.dart';
import 'env.dart';

/// بيشغّل Firebase، ولو في وضع التطوير بيوصّله بالـ Emulators
/// (البورتات نفسها اللي في firebase.json).
Future<void> initFirebase() async {
  await Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform);
  if (!Env.useEmulators) return;

  final host = Env.emulatorHost;
  await FirebaseAuth.instance.useAuthEmulator(host, 9099);
  FirebaseFirestore.instance.useFirestoreEmulator(host, 8080);
  await FirebaseStorage.instance.useStorageEmulator(host, 9199);
  if (kIsWeb) {
    // الـ Emulator مش محتاج reCAPTCHA حقيقي
    await FirebaseAuth.instance.setSettings(appVerificationDisabledForTesting: true);
  }
  debugPrint('🔥 Firebase emulators @ $host');
}
