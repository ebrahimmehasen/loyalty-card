import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'core/theme_mode.dart';
import 'debug/design_debug_screen.dart';
import 'features/auth/auth_status.dart';
import 'features/auth/ui/complete_profile_screen.dart';
import 'features/auth/ui/otp_screen.dart';
import 'features/auth/ui/phone_screen.dart';
import 'features/home/home_screen.dart';
import 'features/home/splash_screen.dart';
import 'features/stamp/pending_stamp_screen.dart';

/// بيبلّغ الـ Router إن حالة الدخول اتغيرت عشان يعيد الـ redirect.
class _AuthListenable extends ChangeNotifier {
  _AuthListenable(Ref ref) {
    ref.listen(authStatusProvider, (_, _) => notifyListeners());
  }
}

final routerProvider = Provider<GoRouter>((ref) {
  return GoRouter(
    initialLocation: '/splash',
    refreshListenable: _AuthListenable(ref),
    redirect: (context, state) {
      final status = ref.read(authStatusProvider);
      final loc = state.matchedLocation;
      final inLogin = loc.startsWith('/login');
      if (kDebugMode && loc.startsWith('/debug')) return null;

      switch (status) {
        case AuthStatus.loading:
          return loc == '/splash' ? null : '/splash';
        case AuthStatus.signedOut:
          return inLogin ? null : '/login';
        case AuthStatus.needsProfile:
          return loc == '/onboarding/profile' ? null : '/onboarding/profile';
        case AuthStatus.ready:
          return (inLogin || loc == '/splash' || loc.startsWith('/onboarding')) ? '/home' : null;
      }
    },
    routes: [
      GoRoute(path: '/splash', builder: (_, _) => const SplashScreen()),
      GoRoute(
        path: '/login',
        builder: (_, _) => const PhoneScreen(),
        routes: [GoRoute(path: 'otp', builder: (_, _) => const OtpScreen())],
      ),
      GoRoute(path: '/onboarding/profile', builder: (_, _) => const CompleteProfileScreen()),
      GoRoute(path: '/home', builder: (_, _) => const HomeScreen()),
      GoRoute(
        path: '/stamp/:token',
        builder: (_, s) => PendingStampScreen(qrToken: s.pathParameters['token']!),
      ),
      if (kDebugMode)
        GoRoute(
          path: '/debug/design',
          builder: (context, _) => Consumer(
            builder: (context, ref, _) => DesignDebugScreen(
              themeMode: ref.watch(themeModeProvider),
              onThemeModeChanged: ref.read(themeModeProvider.notifier).set,
            ),
          ),
        ),
    ],
  );
});
