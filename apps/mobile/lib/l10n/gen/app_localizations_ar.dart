// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class AppLocalizationsAr extends AppLocalizations {
  AppLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get appName => 'كارت الولاء';

  @override
  String get phoneTitle => 'أهلاً بيك 👋';

  @override
  String get phoneSubtitle => 'اكتب رقم موبايلك وهنبعتلك كود تأكيد في رسالة';

  @override
  String get phoneLabel => 'رقم الموبايل';

  @override
  String get phoneHint => '010 0000 0000';

  @override
  String get phoneInvalid =>
      'الرقم لازم يكون 11 رقم ويبدأ بـ 010 أو 011 أو 012 أو 015';

  @override
  String get sendCode => 'ابعت الكود';

  @override
  String get termsNote => 'بالمتابعة، إنت موافق على الشروط وسياسة الخصوصية';

  @override
  String get otpTitle => 'اكتب الكود';

  @override
  String get otpSubtitle => 'بعتنا كود من 6 أرقام على الرقم';

  @override
  String get verify => 'تأكيد';

  @override
  String resendIn(int seconds) {
    return 'تقدر تطلب كود جديد بعد $seconds ثانية';
  }

  @override
  String get resend => 'ابعت الكود تاني';

  @override
  String get codeResent => 'بعتنا كود جديد';

  @override
  String get changeNumber => 'غيّر الرقم';

  @override
  String get profileTitle => 'خلّينا نتعرّف عليك';

  @override
  String get profileSubtitle => 'اسمك وصورتك هيظهروا على كروتك';

  @override
  String get nameLabel => 'الاسم';

  @override
  String get nameHint => 'اكتب اسمك';

  @override
  String get nameRequired => 'اكتب اسمك عشان نكمّل';

  @override
  String get nameTooLong => 'الاسم طويل، خليه أقل من 60 حرف';

  @override
  String get addPhoto => 'ضيف صورة';

  @override
  String get photoOptional => 'اختياري';

  @override
  String get changePhoto => 'غيّر الصورة';

  @override
  String get removePhoto => 'شيل الصورة';

  @override
  String get camera => 'الكاميرا';

  @override
  String get gallery => 'الصور';

  @override
  String get cropTitle => 'ظبّط الصورة';

  @override
  String get cropDone => 'تمام';

  @override
  String get notificationsOptIn =>
      'عايز توصلك إشعارات بالعروض ولما تكون قريب من مكانك المفضل ☕';

  @override
  String get finish => 'يلا بينا';

  @override
  String get errInvalidCode => 'الكود غلط، اتأكد منه وجرّب تاني';

  @override
  String get errCodeExpired => 'الكود انتهى، اطلب كود جديد';

  @override
  String get errTooManyRequests => 'محاولات كتير، استنى شوية وجرّب تاني';

  @override
  String get errNetwork => 'مفيش إنترنت، اتأكد من الاتصال وجرّب تاني';

  @override
  String get errInvalidPhone => 'الرقم ده مش صحيح';

  @override
  String get errQuota => 'مش قادرين نبعت رسايل دلوقتي، جرّب بعد شوية';

  @override
  String get errSessionExpired => 'الجلسة خلصت، ارجع واطلب كود جديد';

  @override
  String get errUpload => 'مقدرناش نرفع الصورة. جرّب تاني أو كمّل من غيرها';

  @override
  String get errSaveProfile => 'مقدرناش نحفظ بياناتك، جرّب تاني';

  @override
  String get errUnknown => 'حصلت مشكلة، جرّب تاني';

  @override
  String homeGreeting(String name) {
    return 'أهلاً يا $name 👋';
  }

  @override
  String get homeEmptyTitle => 'لسه مفيش كروت';

  @override
  String get homeEmptyBody => 'اعمل Scan لـ QR أي فرع عشان تبدأ تجمع نقط';

  @override
  String get signOut => 'تسجيل خروج';

  @override
  String get designSystem => 'نظام التصميم';

  @override
  String get pendingStampTitle => 'استلمنا كود الفرع';

  @override
  String get pendingStampBody => 'تعليم الكارت هيشتغل هنا في التحديث الجاي';

  @override
  String get backHome => 'رجوع للرئيسية';
}
