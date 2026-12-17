import 'package:flutter/foundation.dart';

import '../firebase_options.dart';

/// إعدادات التشغيل من --dart-define
abstract final class Env {
  /// الافتراضي: Emulator في وضع الـ Debug أو لو مفيش مشروع Firebase حقيقي.
  /// للتشغيل على المشروع الحقيقي: --dart-define=USE_EMULATORS=false
  static const bool _useEmulatorsDefine = bool.fromEnvironment('USE_EMULATORS', defaultValue: true);
  static bool get useEmulators => DefaultFirebaseOptions.isPlaceholder || (kDebugMode && _useEmulatorsDefine);

  /// على Android Emulator الـ localhost بتاع الكمبيوتر هو 10.0.2.2.
  /// على موبايل حقيقي: `--dart-define=EMULATOR_HOST=192.168.x.x` (IP الكمبيوتر)
  static String get emulatorHost {
    const host = String.fromEnvironment('EMULATOR_HOST');
    if (host.isNotEmpty) return host;
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) return '10.0.2.2';
    return 'localhost';
  }

  /// دومين الويب (صفحة الـ QR وسياسة الخصوصية). لازم يطابق appLinkHost/APP_LINK_HOST.
  /// غيّره هنا أو بـ --dart-define=APP_DOMAIN=your.domain
  static const String appDomain = String.fromEnvironment('APP_DOMAIN', defaultValue: 'loyalty-card-azure-nine.vercel.app');

  static Uri get privacyUrl => Uri.https(appDomain, '/privacy');

  /// منطق السيرفر (النقط والطلبات والمكافآت) على API الموقع: `<apiBase>/api/fn/<name>`.
  /// غيّره بـ --dart-define=API_BASE=https://xxx.vercel.app لحد ما الدومين يشتغل.
  static const String apiBase = String.fromEnvironment('API_BASE', defaultValue: 'https://$appDomain');
}
