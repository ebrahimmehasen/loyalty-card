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
  String get termsNote => 'بالمتابعة، إنت موافق على سياسة الخصوصية';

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
  String get backHome => 'رجوع للرئيسية';

  @override
  String get scan => 'Scan';

  @override
  String get scanTitle => 'اعمل Scan للـ QR';

  @override
  String get scanHint => 'وجّه الكاميرا على QR الفرع اللي عند الكاشير';

  @override
  String get scanInvalid => 'الكود ده مش QR فرع من عندنا';

  @override
  String get flash => 'الفلاش';

  @override
  String get cameraDeniedTitle => 'محتاجين الكاميرا 📷';

  @override
  String get cameraDeniedBody =>
      'اسمح للتطبيق يستخدم الكاميرا عشان تعمل Scan للـ QR';

  @override
  String get stampLocating => 'بنتأكد إنك في الفرع…';

  @override
  String get stampStamping => 'بنعلّم الكارت…';

  @override
  String get stampSuccessTitle => 'الكارت اتعلّم ☕';

  @override
  String stampWelcome(String brand) {
    return 'أهلاً بيك في $brand! ده أول ختم ليك';
  }

  @override
  String stampRemaining(int count, String reward) {
    return 'فاضلك $count على $reward';
  }

  @override
  String get rewardTitle => 'مبروك 🎉';

  @override
  String rewardBody(String reward, String brand) {
    return 'كمّلت الأختام! $reward مستنيك في $brand';
  }

  @override
  String get rewardHint => 'اطلب من الكاشير يصرفهالك';

  @override
  String get done => 'تمام';

  @override
  String get tryAgain => 'جرّب تاني';

  @override
  String get openSettings => 'افتح الإعدادات';

  @override
  String get allow => 'اسمح';

  @override
  String get errTooFarTitle => 'لازم تكون جوه الفرع عشان الكارت يتعلّم 📍';

  @override
  String errTooFarBody(int meters, String branch) {
    return 'إنت على بُعد حوالي $meters متر من فرع $branch. قرّب شوية وجرّب تاني.';
  }

  @override
  String get errTooFarBodyShort => 'قرّب من الفرع وجرّب تاني.';

  @override
  String get errAlreadyTodayTitle => 'الكارت اتعلّم النهارده خلاص ☕';

  @override
  String errAlreadyTodayBody(String brand) {
    return 'تقدر تعلّم مرة واحدة في اليوم في $brand. مستنيينك بكره! 😊';
  }

  @override
  String get errBranchInactiveTitle => 'الفرع ده مش بيعلّم كروت دلوقتي 🔒';

  @override
  String get errBranchInactiveBody =>
      'جرّب فرع تاني من نفس المكان، أو اسأل الكاشير.';

  @override
  String get errInvalidQrTitle => 'الكود ده مش شغال 🔍';

  @override
  String get errInvalidQrBody =>
      'اتأكد إنه QR الفرع، أو اطلب من الكاشير الكود الجديد.';

  @override
  String get errLocationOffTitle => 'شغّل اللوكيشن 📡';

  @override
  String get errLocationOffBody =>
      'محتاجين نتأكد إنك جوه الفرع عشان الكارت يتعلّم.';

  @override
  String get errLocationDeniedTitle => 'اسمح بالوصول للوكيشن 📍';

  @override
  String get errLocationDeniedBody =>
      'بنستخدمه بس وقت الـ Scan عشان نتأكد إنك في الفرع.';

  @override
  String get errLocationTimeoutTitle => 'مش قادرين نحدد مكانك';

  @override
  String get errLocationTimeoutBody =>
      'قرّب من الشباك أو مكان مفتوح وجرّب تاني.';

  @override
  String get errNetworkTitle => 'مفيش إنترنت 📶';

  @override
  String get errNetworkBody => 'اتأكد من الاتصال وجرّب تاني.';

  @override
  String get errGenericTitle => 'حصلت مشكلة';

  @override
  String get errGenericBody => 'جرّب تاني بعد شوية.';

  @override
  String rewardReadyOnCard(String reward) {
    return '🎉 جاهزة: $reward';
  }

  @override
  String get walletTitle => 'كروتي';

  @override
  String walletCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count كارت',
      few: '$count كروت',
      two: 'كارتين',
      one: 'كارت واحد',
    );
    return '$_temp0';
  }

  @override
  String get useReward => 'استخدم المكافأة';

  @override
  String get redeemTitle => 'ورّي الكود للكاشير';

  @override
  String redeemBody(String reward) {
    return 'الكاشير هيعمله Scan عشان تاخد $reward';
  }

  @override
  String redeemExpiresIn(String time) {
    return 'الكود صالح لمدة $time';
  }

  @override
  String get redeemExpired => 'الكود خلص وقته';

  @override
  String get redeemNewCode => 'اعمل كود جديد';

  @override
  String get redeemDoneTitle => 'بالهنا والشفا ☕';

  @override
  String redeemDoneBody(String reward) {
    return 'اتصرفت $reward. الكارت بدأ من جديد';
  }

  @override
  String get redeemNotEnough => 'لسه الأختام مش كفاية للمكافأة';

  @override
  String get historyTitle => 'سجل الزيارات';

  @override
  String get historyEmpty => 'لسه مفيش زيارات';

  @override
  String get visitScan => 'Scan في الفرع';

  @override
  String get visitOrder => 'طلب من التطبيق';

  @override
  String get visitManual => 'ختم من الكاشير';

  @override
  String get visitRedeem => 'صرف مكافأة';

  @override
  String get statStamps => 'كل الأختام';

  @override
  String get statRewards => 'مكافآت اتصرفت';

  @override
  String get statSince => 'عضو من';

  @override
  String get rewardReadyBanner => 'المكافأة جاهزة! 🎉';

  @override
  String rewardReadyBannerBody(String reward, String brand) {
    return '$reward مستنيك في أي فرع من $brand';
  }

  @override
  String get loadError => 'مقدرناش نحمّل البيانات';

  @override
  String get orderCta => 'اطلب أونلاين';

  @override
  String orderFrom(String brand) {
    return 'اطلب من $brand';
  }

  @override
  String get pickBranchTitle => 'اختار الفرع';

  @override
  String get pickBranchNearest => 'الأقرب ليك الأول';

  @override
  String get pickBranchNoLocation =>
      'شغّل اللوكيشن عشان نرتّب الفروع من الأقرب';

  @override
  String get branchOpen => 'فاتح';

  @override
  String get branchClosed => 'مقفول دلوقتي';

  @override
  String branchHoursToday(String open, String close) {
    return 'النهارده من $open لـ $close';
  }

  @override
  String distanceKm(String km) {
    return '$km كم';
  }

  @override
  String distanceM(int m) {
    return '$m متر';
  }

  @override
  String get noBranches => 'مفيش فروع متاحة دلوقتي';

  @override
  String get menuDoublePoints => '×2 نقط';

  @override
  String get menuDoublePointsHint => 'اطلب من التطبيق واكسب نقطتين بدل نقطة';

  @override
  String get itemUnavailable => 'مش متاح';

  @override
  String get addToCart => 'ضيف';

  @override
  String get menuEmpty => 'المنيو لسه مش جاهز';

  @override
  String get cartView => 'عرض السلة';

  @override
  String cartItems(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count صنف',
      few: '$count أصناف',
      two: 'صنفين',
      one: 'صنف واحد',
    );
    return '$_temp0';
  }

  @override
  String get cartTitle => 'السلة';

  @override
  String get cartItemNote => 'ملاحظة على الصنف (اختياري)';

  @override
  String get cartNotes => 'ملاحظات للفرع';

  @override
  String get cartNotesHint => 'مثلاً: هاستلم بعد ربع ساعة';

  @override
  String get cartTotal => 'الإجمالي';

  @override
  String get payOnPickup => 'الدفع عند الاستلام 💵';

  @override
  String get confirmOrder => 'أكّد الطلب';

  @override
  String get cartEmpty => 'السلة فاضية';

  @override
  String pointsOnOrder(int points) {
    return 'هتكسب $points نقطة على كارتك لما تستلم';
  }

  @override
  String get errBranchClosedTitle => 'الفرع مقفول دلوقتي 🌙';

  @override
  String get errBranchClosedBody => 'اطلب في مواعيد الفرع، أو اختار فرع تاني';

  @override
  String errItemUnavailable(String items) {
    return '$items خلص دلوقتي، شيلناه من السلة';
  }

  @override
  String get errTooManyOpen =>
      'عندك طلبات لسه مفتوحة. استنى لما يخلصوا وبعدين اطلب تاني';

  @override
  String get orderTitle => 'طلبك';

  @override
  String orderNumber(String code) {
    return 'طلب #$code';
  }

  @override
  String get statusPending => 'اتبعت للفرع';

  @override
  String get statusPendingHint => 'مستنيين الفرع يقبل الطلب';

  @override
  String get statusAccepted => 'بيتحضّر';

  @override
  String get statusAcceptedHint => 'الفرع بيجهّز طلبك دلوقتي';

  @override
  String get statusReady => 'جاهز';

  @override
  String statusReadyHint(String branch) {
    return 'استلمه من فرع $branch';
  }

  @override
  String get statusCompleted => 'اتسلّم';

  @override
  String get statusCompletedHint => 'بالهنا والشفا 😋';

  @override
  String get statusCancelled => 'الطلب اتلغى';

  @override
  String get statusCancelledHint => 'تقدر تطلب تاني في أي وقت';

  @override
  String get cancelOrder => 'الغي الطلب';

  @override
  String get cancelConfirm => 'متأكد إنك عايز تلغي الطلب؟';

  @override
  String get keepOrder => 'لأ، كمّل';

  @override
  String pointsAdded(int points, String brand) {
    return '+$points نقطة اتضافت لكارت $brand 🎉';
  }

  @override
  String get viewCard => 'شوف الكارت';

  @override
  String activeOrder(String branch) {
    return 'طلبك من $branch';
  }

  @override
  String get orderItemsTitle => 'الأصناف';

  @override
  String get ok => 'تمام';

  @override
  String get view => 'عرض';

  @override
  String get nearbyTitle => 'هنقولك لما تبقى قريب من مكانك المفضل ☕';

  @override
  String get nearbyBody =>
      'لما تعدّي جنب فرع من الأماكن اللي بتجمع فيها نقط، هيوصلك إشعار عشان متفوّتش النقط ولا المكافأة.';

  @override
  String get nearbyPoint1 => 'إشعار واحد بالكتير في اليوم لكل مكان';

  @override
  String get nearbyPoint2 =>
      'بس للأماكن اللي عندك فيها كارت، ووقت ما الفرع فاتح';

  @override
  String get nearbyPoint3 =>
      'مش بنتتبّع مكانك: الموبايل بس بيعرف لما تقرب من فرع';

  @override
  String get nearbyEnable => 'فعّل الإشعارات';

  @override
  String get nearbyNotNow => 'مش دلوقتي';

  @override
  String get nearbyAlwaysHint =>
      'في الخطوة الجاية اختار «السماح دايماً» عشان الإشعار يوصلك والتطبيق مقفول';

  @override
  String get nearbyOn => 'إشعارات القرب شغالة ✅';

  @override
  String get nearbyOnBody => 'هنقولك لما تقرب من فرع من أماكنك.';

  @override
  String get nearbyDisable => 'إيقاف إشعارات القرب';

  @override
  String get nearbyDeniedLocation =>
      'من غير اللوكيشن مش هنقدر نعرف إنك قريب. التطبيق شغال عادي، وتقدر تفعّلها بعدين من القائمة.';

  @override
  String get nearbyDeniedAlways =>
      'محتاجين «السماح دايماً» عشان الإشعار يوصلك والتطبيق مقفول. تقدر تغيّرها من الإعدادات.';

  @override
  String get nearbyOpenSettings => 'افتح الإعدادات';

  @override
  String get nearbyUnsupported => 'إشعارات القرب متاحة على تطبيق الموبايل بس';

  @override
  String get nearbyMenu => 'إشعارات القرب';

  @override
  String get privacyPolicy => 'سياسة الخصوصية';

  @override
  String get deleteAccount => 'امسح حسابي';

  @override
  String get deleteAccountTitle => 'تمسح حسابك؟';

  @override
  String get deleteAccountBody =>
      'هتتمسح كل كروتك وأختامك والمكافآت اللي لسه ماصرفتهاش، وصورتك وبياناتك. ده مالوش رجوع.';

  @override
  String get deleteAccountConfirm => 'امسح نهائياً';

  @override
  String get deleteAccountKeep => 'لأ، خليه';

  @override
  String get deleteAccountDeleting => 'بنمسح حسابك…';

  @override
  String get deleteAccountDone => 'اتمسح حسابك. نتمنى نشوفك تاني 👋';

  @override
  String get deleteAccountOpenOrders =>
      'عندك طلب لسه شغال. استنى لما تستلمه أو الغيه، وبعدين امسح حسابك.';
}
