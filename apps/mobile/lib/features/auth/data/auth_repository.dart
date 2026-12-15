import 'dart:async';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// نتيجة إرسال الكود. على الموبايل فيها verificationId، وعلى الويب ConfirmationResult.
class PhoneVerification {
  const PhoneVerification._({
    required this.phoneE164,
    this.verificationId,
    this.resendToken,
    this.webConfirmation,
    this.autoVerified = false,
  });

  final String phoneE164;
  final String? verificationId;
  final int? resendToken;
  final ConfirmationResult? webConfirmation;

  /// أندرويد ساعات بيقرا الـ SMS لوحده ويعمل Login من غير ما العميل يكتب الكود.
  final bool autoVerified;
}

class AuthRepository {
  AuthRepository(this._auth);
  final FirebaseAuth _auth;

  Stream<User?> authStateChanges() => _auth.authStateChanges();
  User? get currentUser => _auth.currentUser;

  /// يبعت كود OTP. [resendToken] من المحاولة اللي قبلها لإعادة الإرسال.
  Future<PhoneVerification> sendCode(String phoneE164, {int? resendToken}) async {
    await _auth.setLanguageCode('ar');

    if (kIsWeb) {
      final confirmation = await _auth.signInWithPhoneNumber(phoneE164);
      return PhoneVerification._(phoneE164: phoneE164, webConfirmation: confirmation);
    }

    final completer = Completer<PhoneVerification>();
    await _auth.verifyPhoneNumber(
      phoneNumber: phoneE164,
      forceResendingToken: resendToken,
      timeout: const Duration(seconds: 60),
      verificationCompleted: (credential) async {
        // قراية أوتوماتيك للـ SMS (أندرويد)
        try {
          await _auth.signInWithCredential(credential);
          if (!completer.isCompleted) {
            completer.complete(PhoneVerification._(phoneE164: phoneE164, autoVerified: true));
          }
        } catch (e) {
          if (!completer.isCompleted) completer.completeError(e);
        }
      },
      verificationFailed: (e) {
        if (!completer.isCompleted) completer.completeError(e);
      },
      codeSent: (verificationId, token) {
        if (!completer.isCompleted) {
          completer.complete(PhoneVerification._(
            phoneE164: phoneE164,
            verificationId: verificationId,
            resendToken: token,
          ));
        }
      },
      codeAutoRetrievalTimeout: (_) {},
    );
    return completer.future;
  }

  /// يتأكد من الكود ويعمل Login.
  Future<UserCredential> verifyCode(PhoneVerification v, String code) {
    if (v.webConfirmation != null) return v.webConfirmation!.confirm(code);
    final credential = PhoneAuthProvider.credential(verificationId: v.verificationId!, smsCode: code);
    return _auth.signInWithCredential(credential);
  }

  Future<void> signOut() => _auth.signOut();
}

final firebaseAuthProvider = Provider((_) => FirebaseAuth.instance);
final authRepositoryProvider = Provider((ref) => AuthRepository(ref.watch(firebaseAuthProvider)));
final authStateProvider = StreamProvider<User?>((ref) => ref.watch(authRepositoryProvider).authStateChanges());
