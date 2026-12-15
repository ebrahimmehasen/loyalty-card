import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'data/auth_repository.dart';
import 'data/profile_repository.dart';

enum AuthStatus { loading, signedOut, needsProfile, ready }

/// حالة الدخول اللي الـ Router بيقرر بيها يودّي العميل فين.
final authStatusProvider = Provider<AuthStatus>((ref) {
  final auth = ref.watch(authStateProvider);
  if (auth.isLoading && !auth.hasValue) return AuthStatus.loading;
  final user = auth.value;
  if (user == null) return AuthStatus.signedOut;

  final profile = ref.watch(currentProfileProvider);
  if (profile.isLoading && !profile.hasValue) return AuthStatus.loading;
  if (profile.hasError) return AuthStatus.needsProfile;
  return profile.value == null ? AuthStatus.needsProfile : AuthStatus.ready;
});
