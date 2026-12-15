import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'core/theme_mode.dart';
import 'debug/design_debug_screen.dart';
import 'features/auth/auth_status.dart';
import 'features/auth/ui/complete_profile_screen.dart';
import 'features/auth/ui/otp_screen.dart';
import 'features/auth/ui/phone_screen.dart';
import 'features/home/home_screen.dart';
import 'features/home/splash_screen.dart';
import 'core/pending_branch_token.dart';
import 'features/stamp/data/qr_link.dart';
import 'features/stamp/ui/scanner_screen.dart';
import 'features/stamp/ui/stamp_screen.dart';
import 'features/nearby/ui/nearby_intro_screen.dart';
import 'features/order/ui/branch_picker_screen.dart';
import 'features/order/ui/cart_screen.dart';
import 'features/order/ui/menu_screen.dart';
import 'features/order/ui/order_tracking_screen.dart';
import 'features/wallet/ui/card_details_screen.dart';
import 'features/wallet/ui/redeem_screen.dart';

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

      // رابط الـ QR من الكاميرا العادية (App Link): /s/{qrToken}
      if (loc.startsWith('/s/')) {
        final token = state.pathParameters['token'] ?? '';
        if (!isValidQrToken(token)) return '/home';
        if (status == AuthStatus.ready) return '/stamp/${Uri.encodeComponent(token)}';
        // لسه مش عامل Login: نحفظ الكود ونكمّل بعد الدخول (الرئيسية بتاخده)
        ref.read(pendingBranchTokenStoreProvider).save(token);
        return status == AuthStatus.loading ? '/splash' : (status == AuthStatus.signedOut ? '/login' : '/onboarding/profile');
      }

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
      GoRoute(path: '/scan', builder: (_, _) => const ScannerScreen()),
      GoRoute(
        path: '/card/:cardId',
        builder: (_, s) => CardDetailsScreen(cardId: s.pathParameters['cardId']!),
        routes: [
          GoRoute(
            path: 'redeem',
            pageBuilder: (_, s) => MaterialPage(
              fullscreenDialog: true,
              child: RedeemScreen(cardId: s.pathParameters['cardId']!),
            ),
          ),
        ],
      ),
      GoRoute(
        path: '/order',
        builder: (_, s) => BranchPickerScreen(brandId: s.uri.queryParameters['brand']),
        routes: [
          GoRoute(
            path: ':branchId',
            builder: (_, s) => MenuScreen(branchId: s.pathParameters['branchId']!),
            routes: [
              GoRoute(path: 'cart', builder: (_, s) => CartScreen(branchId: s.pathParameters['branchId']!)),
            ],
          ),
        ],
      ),
      GoRoute(
        path: '/nearby',
        pageBuilder: (_, _) => const MaterialPage(fullscreenDialog: true, child: NearbyIntroScreen()),
      ),
      GoRoute(path: '/orders/:orderId', builder: (_, s) => OrderTrackingScreen(orderId: s.pathParameters['orderId']!)),
      GoRoute(
        path: '/stamp/:token',
        // المفتاح بالكود: Scan لفرع تاني يبدأ الشاشة من الأول بدل ما يعيد استخدامها
        builder: (_, s) => StampScreen(key: ValueKey(s.pathParameters['token']), qrToken: s.pathParameters['token']!),
      ),
      // بيتحوّل في الـ redirect فوق، مش بيتعرض أبداً
      GoRoute(path: '/s/:token', builder: (_, _) => const SplashScreen()),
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
