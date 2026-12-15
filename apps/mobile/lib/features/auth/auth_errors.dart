import 'package:firebase_auth/firebase_auth.dart';

import '../../l10n/gen/app_localizations.dart';
import 'data/profile_repository.dart';

/// يحوّل أي Error لرسالة عربي واضحة.
String authErrorMessage(AppLocalizations l, Object error) {
  if (error is ProfileUploadException) return l.errUpload;
  if (error is FirebaseAuthException) {
    return switch (error.code) {
      'invalid-verification-code' => l.errInvalidCode,
      'code-expired' || 'session-expired' => l.errCodeExpired,
      'invalid-verification-id' || 'missing-verification-id' => l.errSessionExpired,
      'too-many-requests' => l.errTooManyRequests,
      'network-request-failed' => l.errNetwork,
      'invalid-phone-number' || 'missing-phone-number' => l.errInvalidPhone,
      'quota-exceeded' => l.errQuota,
      _ => l.errUnknown,
    };
  }
  if (error is FirebaseException && error.code == 'unavailable') return l.errNetwork;
  return l.errUnknown;
}
