import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'app_localizations_ar.dart';
import 'app_localizations_en.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'gen/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppLocalizations.localizationsDelegates,
///   supportedLocales: AppLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AppLocalizations.supportedLocales
/// property.
abstract class AppLocalizations {
  AppLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations)!;
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('ar'),
    Locale('en'),
  ];

  /// No description provided for @appName.
  ///
  /// In ar, this message translates to:
  /// **'كارت الولاء'**
  String get appName;

  /// No description provided for @phoneTitle.
  ///
  /// In ar, this message translates to:
  /// **'أهلاً بيك 👋'**
  String get phoneTitle;

  /// No description provided for @phoneSubtitle.
  ///
  /// In ar, this message translates to:
  /// **'اكتب رقم موبايلك وهنبعتلك كود تأكيد في رسالة'**
  String get phoneSubtitle;

  /// No description provided for @phoneLabel.
  ///
  /// In ar, this message translates to:
  /// **'رقم الموبايل'**
  String get phoneLabel;

  /// No description provided for @phoneHint.
  ///
  /// In ar, this message translates to:
  /// **'010 0000 0000'**
  String get phoneHint;

  /// No description provided for @phoneInvalid.
  ///
  /// In ar, this message translates to:
  /// **'الرقم لازم يكون 11 رقم ويبدأ بـ 010 أو 011 أو 012 أو 015'**
  String get phoneInvalid;

  /// No description provided for @sendCode.
  ///
  /// In ar, this message translates to:
  /// **'ابعت الكود'**
  String get sendCode;

  /// No description provided for @termsNote.
  ///
  /// In ar, this message translates to:
  /// **'بالمتابعة، إنت موافق على سياسة الخصوصية'**
  String get termsNote;

  /// No description provided for @otpTitle.
  ///
  /// In ar, this message translates to:
  /// **'اكتب الكود'**
  String get otpTitle;

  /// No description provided for @otpSubtitle.
  ///
  /// In ar, this message translates to:
  /// **'بعتنا كود من 6 أرقام على الرقم'**
  String get otpSubtitle;

  /// No description provided for @verify.
  ///
  /// In ar, this message translates to:
  /// **'تأكيد'**
  String get verify;

  /// No description provided for @resendIn.
  ///
  /// In ar, this message translates to:
  /// **'تقدر تطلب كود جديد بعد {seconds} ثانية'**
  String resendIn(int seconds);

  /// No description provided for @resend.
  ///
  /// In ar, this message translates to:
  /// **'ابعت الكود تاني'**
  String get resend;

  /// No description provided for @codeResent.
  ///
  /// In ar, this message translates to:
  /// **'بعتنا كود جديد'**
  String get codeResent;

  /// No description provided for @changeNumber.
  ///
  /// In ar, this message translates to:
  /// **'غيّر الرقم'**
  String get changeNumber;

  /// No description provided for @profileTitle.
  ///
  /// In ar, this message translates to:
  /// **'خلّينا نتعرّف عليك'**
  String get profileTitle;

  /// No description provided for @profileSubtitle.
  ///
  /// In ar, this message translates to:
  /// **'اسمك وصورتك هيظهروا على كروتك'**
  String get profileSubtitle;

  /// No description provided for @nameLabel.
  ///
  /// In ar, this message translates to:
  /// **'الاسم'**
  String get nameLabel;

  /// No description provided for @nameHint.
  ///
  /// In ar, this message translates to:
  /// **'اكتب اسمك'**
  String get nameHint;

  /// No description provided for @nameRequired.
  ///
  /// In ar, this message translates to:
  /// **'اكتب اسمك عشان نكمّل'**
  String get nameRequired;

  /// No description provided for @nameTooLong.
  ///
  /// In ar, this message translates to:
  /// **'الاسم طويل، خليه أقل من 60 حرف'**
  String get nameTooLong;

  /// No description provided for @addPhoto.
  ///
  /// In ar, this message translates to:
  /// **'ضيف صورة'**
  String get addPhoto;

  /// No description provided for @photoOptional.
  ///
  /// In ar, this message translates to:
  /// **'اختياري'**
  String get photoOptional;

  /// No description provided for @changePhoto.
  ///
  /// In ar, this message translates to:
  /// **'غيّر الصورة'**
  String get changePhoto;

  /// No description provided for @removePhoto.
  ///
  /// In ar, this message translates to:
  /// **'شيل الصورة'**
  String get removePhoto;

  /// No description provided for @camera.
  ///
  /// In ar, this message translates to:
  /// **'الكاميرا'**
  String get camera;

  /// No description provided for @gallery.
  ///
  /// In ar, this message translates to:
  /// **'الصور'**
  String get gallery;

  /// No description provided for @cropTitle.
  ///
  /// In ar, this message translates to:
  /// **'ظبّط الصورة'**
  String get cropTitle;

  /// No description provided for @cropDone.
  ///
  /// In ar, this message translates to:
  /// **'تمام'**
  String get cropDone;

  /// No description provided for @notificationsOptIn.
  ///
  /// In ar, this message translates to:
  /// **'عايز توصلك إشعارات بالعروض ولما تكون قريب من مكانك المفضل ☕'**
  String get notificationsOptIn;

  /// No description provided for @finish.
  ///
  /// In ar, this message translates to:
  /// **'يلا بينا'**
  String get finish;

  /// No description provided for @errInvalidCode.
  ///
  /// In ar, this message translates to:
  /// **'الكود غلط، اتأكد منه وجرّب تاني'**
  String get errInvalidCode;

  /// No description provided for @errCodeExpired.
  ///
  /// In ar, this message translates to:
  /// **'الكود انتهى، اطلب كود جديد'**
  String get errCodeExpired;

  /// No description provided for @errTooManyRequests.
  ///
  /// In ar, this message translates to:
  /// **'محاولات كتير، استنى شوية وجرّب تاني'**
  String get errTooManyRequests;

  /// No description provided for @errNetwork.
  ///
  /// In ar, this message translates to:
  /// **'مفيش إنترنت، اتأكد من الاتصال وجرّب تاني'**
  String get errNetwork;

  /// No description provided for @errInvalidPhone.
  ///
  /// In ar, this message translates to:
  /// **'الرقم ده مش صحيح'**
  String get errInvalidPhone;

  /// No description provided for @errQuota.
  ///
  /// In ar, this message translates to:
  /// **'مش قادرين نبعت رسايل دلوقتي، جرّب بعد شوية'**
  String get errQuota;

  /// No description provided for @errSessionExpired.
  ///
  /// In ar, this message translates to:
  /// **'الجلسة خلصت، ارجع واطلب كود جديد'**
  String get errSessionExpired;

  /// No description provided for @errUpload.
  ///
  /// In ar, this message translates to:
  /// **'مقدرناش نرفع الصورة. جرّب تاني أو كمّل من غيرها'**
  String get errUpload;

  /// No description provided for @errSaveProfile.
  ///
  /// In ar, this message translates to:
  /// **'مقدرناش نحفظ بياناتك، جرّب تاني'**
  String get errSaveProfile;

  /// No description provided for @errUnknown.
  ///
  /// In ar, this message translates to:
  /// **'حصلت مشكلة، جرّب تاني'**
  String get errUnknown;

  /// No description provided for @homeGreeting.
  ///
  /// In ar, this message translates to:
  /// **'أهلاً يا {name} 👋'**
  String homeGreeting(String name);

  /// No description provided for @homeEmptyTitle.
  ///
  /// In ar, this message translates to:
  /// **'لسه مفيش كروت'**
  String get homeEmptyTitle;

  /// No description provided for @homeEmptyBody.
  ///
  /// In ar, this message translates to:
  /// **'اعمل Scan لـ QR أي فرع عشان تبدأ تجمع نقط'**
  String get homeEmptyBody;

  /// No description provided for @signOut.
  ///
  /// In ar, this message translates to:
  /// **'تسجيل خروج'**
  String get signOut;

  /// No description provided for @designSystem.
  ///
  /// In ar, this message translates to:
  /// **'نظام التصميم'**
  String get designSystem;

  /// No description provided for @backHome.
  ///
  /// In ar, this message translates to:
  /// **'رجوع للرئيسية'**
  String get backHome;

  /// No description provided for @scan.
  ///
  /// In ar, this message translates to:
  /// **'Scan'**
  String get scan;

  /// No description provided for @scanTitle.
  ///
  /// In ar, this message translates to:
  /// **'اعمل Scan للـ QR'**
  String get scanTitle;

  /// No description provided for @scanHint.
  ///
  /// In ar, this message translates to:
  /// **'وجّه الكاميرا على QR الفرع اللي عند الكاشير'**
  String get scanHint;

  /// No description provided for @scanInvalid.
  ///
  /// In ar, this message translates to:
  /// **'الكود ده مش QR فرع من عندنا'**
  String get scanInvalid;

  /// No description provided for @flash.
  ///
  /// In ar, this message translates to:
  /// **'الفلاش'**
  String get flash;

  /// No description provided for @cameraDeniedTitle.
  ///
  /// In ar, this message translates to:
  /// **'محتاجين الكاميرا 📷'**
  String get cameraDeniedTitle;

  /// No description provided for @cameraDeniedBody.
  ///
  /// In ar, this message translates to:
  /// **'اسمح للتطبيق يستخدم الكاميرا عشان تعمل Scan للـ QR'**
  String get cameraDeniedBody;

  /// No description provided for @stampLocating.
  ///
  /// In ar, this message translates to:
  /// **'بنتأكد إنك في الفرع…'**
  String get stampLocating;

  /// No description provided for @stampStamping.
  ///
  /// In ar, this message translates to:
  /// **'بنعلّم الكارت…'**
  String get stampStamping;

  /// No description provided for @stampSuccessTitle.
  ///
  /// In ar, this message translates to:
  /// **'الكارت اتعلّم ☕'**
  String get stampSuccessTitle;

  /// No description provided for @stampWelcome.
  ///
  /// In ar, this message translates to:
  /// **'أهلاً بيك في {brand}! ده أول ختم ليك'**
  String stampWelcome(String brand);

  /// No description provided for @stampRemaining.
  ///
  /// In ar, this message translates to:
  /// **'فاضلك {count} على {reward}'**
  String stampRemaining(int count, String reward);

  /// No description provided for @rewardTitle.
  ///
  /// In ar, this message translates to:
  /// **'مبروك 🎉'**
  String get rewardTitle;

  /// No description provided for @rewardBody.
  ///
  /// In ar, this message translates to:
  /// **'كمّلت الأختام! {reward} مستنيك في {brand}'**
  String rewardBody(String reward, String brand);

  /// No description provided for @rewardHint.
  ///
  /// In ar, this message translates to:
  /// **'اطلب من الكاشير يصرفهالك'**
  String get rewardHint;

  /// No description provided for @done.
  ///
  /// In ar, this message translates to:
  /// **'تمام'**
  String get done;

  /// No description provided for @tryAgain.
  ///
  /// In ar, this message translates to:
  /// **'جرّب تاني'**
  String get tryAgain;

  /// No description provided for @openSettings.
  ///
  /// In ar, this message translates to:
  /// **'افتح الإعدادات'**
  String get openSettings;

  /// No description provided for @allow.
  ///
  /// In ar, this message translates to:
  /// **'اسمح'**
  String get allow;

  /// No description provided for @errTooFarTitle.
  ///
  /// In ar, this message translates to:
  /// **'لازم تكون جوه الفرع عشان الكارت يتعلّم 📍'**
  String get errTooFarTitle;

  /// No description provided for @errTooFarBody.
  ///
  /// In ar, this message translates to:
  /// **'إنت على بُعد حوالي {meters} متر من فرع {branch}. قرّب شوية وجرّب تاني.'**
  String errTooFarBody(int meters, String branch);

  /// No description provided for @errTooFarBodyShort.
  ///
  /// In ar, this message translates to:
  /// **'قرّب من الفرع وجرّب تاني.'**
  String get errTooFarBodyShort;

  /// No description provided for @errAlreadyTodayTitle.
  ///
  /// In ar, this message translates to:
  /// **'الكارت اتعلّم النهارده خلاص ☕'**
  String get errAlreadyTodayTitle;

  /// No description provided for @errAlreadyTodayBody.
  ///
  /// In ar, this message translates to:
  /// **'تقدر تعلّم مرة واحدة في اليوم في {brand}. مستنيينك بكره! 😊'**
  String errAlreadyTodayBody(String brand);

  /// No description provided for @errBranchInactiveTitle.
  ///
  /// In ar, this message translates to:
  /// **'الفرع ده مش بيعلّم كروت دلوقتي 🔒'**
  String get errBranchInactiveTitle;

  /// No description provided for @errBranchInactiveBody.
  ///
  /// In ar, this message translates to:
  /// **'جرّب فرع تاني من نفس المكان، أو اسأل الكاشير.'**
  String get errBranchInactiveBody;

  /// No description provided for @errInvalidQrTitle.
  ///
  /// In ar, this message translates to:
  /// **'الكود ده مش شغال 🔍'**
  String get errInvalidQrTitle;

  /// No description provided for @errInvalidQrBody.
  ///
  /// In ar, this message translates to:
  /// **'اتأكد إنه QR الفرع، أو اطلب من الكاشير الكود الجديد.'**
  String get errInvalidQrBody;

  /// No description provided for @errLocationOffTitle.
  ///
  /// In ar, this message translates to:
  /// **'شغّل اللوكيشن 📡'**
  String get errLocationOffTitle;

  /// No description provided for @errLocationOffBody.
  ///
  /// In ar, this message translates to:
  /// **'محتاجين نتأكد إنك جوه الفرع عشان الكارت يتعلّم.'**
  String get errLocationOffBody;

  /// No description provided for @errLocationDeniedTitle.
  ///
  /// In ar, this message translates to:
  /// **'اسمح بالوصول للوكيشن 📍'**
  String get errLocationDeniedTitle;

  /// No description provided for @errLocationDeniedBody.
  ///
  /// In ar, this message translates to:
  /// **'بنستخدمه بس وقت الـ Scan عشان نتأكد إنك في الفرع.'**
  String get errLocationDeniedBody;

  /// No description provided for @errLocationTimeoutTitle.
  ///
  /// In ar, this message translates to:
  /// **'مش قادرين نحدد مكانك'**
  String get errLocationTimeoutTitle;

  /// No description provided for @errLocationTimeoutBody.
  ///
  /// In ar, this message translates to:
  /// **'قرّب من الشباك أو مكان مفتوح وجرّب تاني.'**
  String get errLocationTimeoutBody;

  /// No description provided for @errNetworkTitle.
  ///
  /// In ar, this message translates to:
  /// **'مفيش إنترنت 📶'**
  String get errNetworkTitle;

  /// No description provided for @errNetworkBody.
  ///
  /// In ar, this message translates to:
  /// **'اتأكد من الاتصال وجرّب تاني.'**
  String get errNetworkBody;

  /// No description provided for @errGenericTitle.
  ///
  /// In ar, this message translates to:
  /// **'حصلت مشكلة'**
  String get errGenericTitle;

  /// No description provided for @errGenericBody.
  ///
  /// In ar, this message translates to:
  /// **'جرّب تاني بعد شوية.'**
  String get errGenericBody;

  /// No description provided for @rewardReadyOnCard.
  ///
  /// In ar, this message translates to:
  /// **'🎉 جاهزة: {reward}'**
  String rewardReadyOnCard(String reward);

  /// No description provided for @walletTitle.
  ///
  /// In ar, this message translates to:
  /// **'كروتي'**
  String get walletTitle;

  /// No description provided for @walletCount.
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, =1{كارت واحد} =2{كارتين} few{{count} كروت} other{{count} كارت}}'**
  String walletCount(int count);

  /// No description provided for @useReward.
  ///
  /// In ar, this message translates to:
  /// **'استخدم المكافأة'**
  String get useReward;

  /// No description provided for @redeemTitle.
  ///
  /// In ar, this message translates to:
  /// **'ورّي الكود للكاشير'**
  String get redeemTitle;

  /// No description provided for @redeemBody.
  ///
  /// In ar, this message translates to:
  /// **'الكاشير هيعمله Scan عشان تاخد {reward}'**
  String redeemBody(String reward);

  /// No description provided for @redeemExpiresIn.
  ///
  /// In ar, this message translates to:
  /// **'الكود صالح لمدة {time}'**
  String redeemExpiresIn(String time);

  /// No description provided for @redeemExpired.
  ///
  /// In ar, this message translates to:
  /// **'الكود خلص وقته'**
  String get redeemExpired;

  /// No description provided for @redeemNewCode.
  ///
  /// In ar, this message translates to:
  /// **'اعمل كود جديد'**
  String get redeemNewCode;

  /// No description provided for @redeemDoneTitle.
  ///
  /// In ar, this message translates to:
  /// **'بالهنا والشفا ☕'**
  String get redeemDoneTitle;

  /// No description provided for @redeemDoneBody.
  ///
  /// In ar, this message translates to:
  /// **'اتصرفت {reward}. الكارت بدأ من جديد'**
  String redeemDoneBody(String reward);

  /// No description provided for @redeemNotEnough.
  ///
  /// In ar, this message translates to:
  /// **'لسه الأختام مش كفاية للمكافأة'**
  String get redeemNotEnough;

  /// No description provided for @historyTitle.
  ///
  /// In ar, this message translates to:
  /// **'سجل الزيارات'**
  String get historyTitle;

  /// No description provided for @historyEmpty.
  ///
  /// In ar, this message translates to:
  /// **'لسه مفيش زيارات'**
  String get historyEmpty;

  /// No description provided for @visitScan.
  ///
  /// In ar, this message translates to:
  /// **'Scan في الفرع'**
  String get visitScan;

  /// No description provided for @visitOrder.
  ///
  /// In ar, this message translates to:
  /// **'طلب من التطبيق'**
  String get visitOrder;

  /// No description provided for @visitManual.
  ///
  /// In ar, this message translates to:
  /// **'ختم من الكاشير'**
  String get visitManual;

  /// No description provided for @visitRedeem.
  ///
  /// In ar, this message translates to:
  /// **'صرف مكافأة'**
  String get visitRedeem;

  /// No description provided for @statStamps.
  ///
  /// In ar, this message translates to:
  /// **'كل الأختام'**
  String get statStamps;

  /// No description provided for @statRewards.
  ///
  /// In ar, this message translates to:
  /// **'مكافآت اتصرفت'**
  String get statRewards;

  /// No description provided for @statSince.
  ///
  /// In ar, this message translates to:
  /// **'عضو من'**
  String get statSince;

  /// No description provided for @rewardReadyBanner.
  ///
  /// In ar, this message translates to:
  /// **'المكافأة جاهزة! 🎉'**
  String get rewardReadyBanner;

  /// No description provided for @rewardReadyBannerBody.
  ///
  /// In ar, this message translates to:
  /// **'{reward} مستنيك في أي فرع من {brand}'**
  String rewardReadyBannerBody(String reward, String brand);

  /// No description provided for @loadError.
  ///
  /// In ar, this message translates to:
  /// **'مقدرناش نحمّل البيانات'**
  String get loadError;

  /// No description provided for @orderCta.
  ///
  /// In ar, this message translates to:
  /// **'اطلب أونلاين'**
  String get orderCta;

  /// No description provided for @orderFrom.
  ///
  /// In ar, this message translates to:
  /// **'اطلب من {brand}'**
  String orderFrom(String brand);

  /// No description provided for @pickBranchTitle.
  ///
  /// In ar, this message translates to:
  /// **'اختار الفرع'**
  String get pickBranchTitle;

  /// No description provided for @pickBranchNearest.
  ///
  /// In ar, this message translates to:
  /// **'الأقرب ليك الأول'**
  String get pickBranchNearest;

  /// No description provided for @pickBranchNoLocation.
  ///
  /// In ar, this message translates to:
  /// **'شغّل اللوكيشن عشان نرتّب الفروع من الأقرب'**
  String get pickBranchNoLocation;

  /// No description provided for @branchOpen.
  ///
  /// In ar, this message translates to:
  /// **'فاتح'**
  String get branchOpen;

  /// No description provided for @branchClosed.
  ///
  /// In ar, this message translates to:
  /// **'مقفول دلوقتي'**
  String get branchClosed;

  /// No description provided for @branchHoursToday.
  ///
  /// In ar, this message translates to:
  /// **'النهارده من {open} لـ {close}'**
  String branchHoursToday(String open, String close);

  /// No description provided for @distanceKm.
  ///
  /// In ar, this message translates to:
  /// **'{km} كم'**
  String distanceKm(String km);

  /// No description provided for @distanceM.
  ///
  /// In ar, this message translates to:
  /// **'{m} متر'**
  String distanceM(int m);

  /// No description provided for @noBranches.
  ///
  /// In ar, this message translates to:
  /// **'مفيش فروع متاحة دلوقتي'**
  String get noBranches;

  /// No description provided for @menuDoublePoints.
  ///
  /// In ar, this message translates to:
  /// **'×2 نقط'**
  String get menuDoublePoints;

  /// No description provided for @menuDoublePointsHint.
  ///
  /// In ar, this message translates to:
  /// **'اطلب من التطبيق واكسب نقطتين بدل نقطة'**
  String get menuDoublePointsHint;

  /// No description provided for @itemUnavailable.
  ///
  /// In ar, this message translates to:
  /// **'مش متاح'**
  String get itemUnavailable;

  /// No description provided for @addToCart.
  ///
  /// In ar, this message translates to:
  /// **'ضيف'**
  String get addToCart;

  /// No description provided for @menuEmpty.
  ///
  /// In ar, this message translates to:
  /// **'المنيو لسه مش جاهز'**
  String get menuEmpty;

  /// No description provided for @cartView.
  ///
  /// In ar, this message translates to:
  /// **'عرض السلة'**
  String get cartView;

  /// No description provided for @cartItems.
  ///
  /// In ar, this message translates to:
  /// **'{count, plural, =1{صنف واحد} =2{صنفين} few{{count} أصناف} other{{count} صنف}}'**
  String cartItems(int count);

  /// No description provided for @cartTitle.
  ///
  /// In ar, this message translates to:
  /// **'السلة'**
  String get cartTitle;

  /// No description provided for @cartItemNote.
  ///
  /// In ar, this message translates to:
  /// **'ملاحظة على الصنف (اختياري)'**
  String get cartItemNote;

  /// No description provided for @cartNotes.
  ///
  /// In ar, this message translates to:
  /// **'ملاحظات للفرع'**
  String get cartNotes;

  /// No description provided for @cartNotesHint.
  ///
  /// In ar, this message translates to:
  /// **'مثلاً: هاستلم بعد ربع ساعة'**
  String get cartNotesHint;

  /// No description provided for @cartTotal.
  ///
  /// In ar, this message translates to:
  /// **'الإجمالي'**
  String get cartTotal;

  /// No description provided for @payOnPickup.
  ///
  /// In ar, this message translates to:
  /// **'الدفع عند الاستلام 💵'**
  String get payOnPickup;

  /// No description provided for @confirmOrder.
  ///
  /// In ar, this message translates to:
  /// **'أكّد الطلب'**
  String get confirmOrder;

  /// No description provided for @cartEmpty.
  ///
  /// In ar, this message translates to:
  /// **'السلة فاضية'**
  String get cartEmpty;

  /// No description provided for @pointsOnOrder.
  ///
  /// In ar, this message translates to:
  /// **'هتكسب {points} نقطة على كارتك لما تستلم'**
  String pointsOnOrder(int points);

  /// No description provided for @errBranchClosedTitle.
  ///
  /// In ar, this message translates to:
  /// **'الفرع مقفول دلوقتي 🌙'**
  String get errBranchClosedTitle;

  /// No description provided for @errBranchClosedBody.
  ///
  /// In ar, this message translates to:
  /// **'اطلب في مواعيد الفرع، أو اختار فرع تاني'**
  String get errBranchClosedBody;

  /// No description provided for @errItemUnavailable.
  ///
  /// In ar, this message translates to:
  /// **'{items} خلص دلوقتي، شيلناه من السلة'**
  String errItemUnavailable(String items);

  /// No description provided for @errTooManyOpen.
  ///
  /// In ar, this message translates to:
  /// **'عندك طلبات لسه مفتوحة. استنى لما يخلصوا وبعدين اطلب تاني'**
  String get errTooManyOpen;

  /// No description provided for @orderTitle.
  ///
  /// In ar, this message translates to:
  /// **'طلبك'**
  String get orderTitle;

  /// No description provided for @orderNumber.
  ///
  /// In ar, this message translates to:
  /// **'طلب #{code}'**
  String orderNumber(String code);

  /// No description provided for @statusPending.
  ///
  /// In ar, this message translates to:
  /// **'اتبعت للفرع'**
  String get statusPending;

  /// No description provided for @statusPendingHint.
  ///
  /// In ar, this message translates to:
  /// **'مستنيين الفرع يقبل الطلب'**
  String get statusPendingHint;

  /// No description provided for @statusAccepted.
  ///
  /// In ar, this message translates to:
  /// **'بيتحضّر'**
  String get statusAccepted;

  /// No description provided for @statusAcceptedHint.
  ///
  /// In ar, this message translates to:
  /// **'الفرع بيجهّز طلبك دلوقتي'**
  String get statusAcceptedHint;

  /// No description provided for @statusReady.
  ///
  /// In ar, this message translates to:
  /// **'جاهز'**
  String get statusReady;

  /// No description provided for @statusReadyHint.
  ///
  /// In ar, this message translates to:
  /// **'استلمه من فرع {branch}'**
  String statusReadyHint(String branch);

  /// No description provided for @statusCompleted.
  ///
  /// In ar, this message translates to:
  /// **'اتسلّم'**
  String get statusCompleted;

  /// No description provided for @statusCompletedHint.
  ///
  /// In ar, this message translates to:
  /// **'بالهنا والشفا 😋'**
  String get statusCompletedHint;

  /// No description provided for @statusCancelled.
  ///
  /// In ar, this message translates to:
  /// **'الطلب اتلغى'**
  String get statusCancelled;

  /// No description provided for @statusCancelledHint.
  ///
  /// In ar, this message translates to:
  /// **'تقدر تطلب تاني في أي وقت'**
  String get statusCancelledHint;

  /// No description provided for @cancelOrder.
  ///
  /// In ar, this message translates to:
  /// **'الغي الطلب'**
  String get cancelOrder;

  /// No description provided for @cancelConfirm.
  ///
  /// In ar, this message translates to:
  /// **'متأكد إنك عايز تلغي الطلب؟'**
  String get cancelConfirm;

  /// No description provided for @keepOrder.
  ///
  /// In ar, this message translates to:
  /// **'لأ، كمّل'**
  String get keepOrder;

  /// No description provided for @pointsAdded.
  ///
  /// In ar, this message translates to:
  /// **'+{points} نقطة اتضافت لكارت {brand} 🎉'**
  String pointsAdded(int points, String brand);

  /// No description provided for @viewCard.
  ///
  /// In ar, this message translates to:
  /// **'شوف الكارت'**
  String get viewCard;

  /// No description provided for @activeOrder.
  ///
  /// In ar, this message translates to:
  /// **'طلبك من {branch}'**
  String activeOrder(String branch);

  /// No description provided for @orderItemsTitle.
  ///
  /// In ar, this message translates to:
  /// **'الأصناف'**
  String get orderItemsTitle;

  /// No description provided for @ok.
  ///
  /// In ar, this message translates to:
  /// **'تمام'**
  String get ok;

  /// No description provided for @view.
  ///
  /// In ar, this message translates to:
  /// **'عرض'**
  String get view;

  /// No description provided for @nearbyTitle.
  ///
  /// In ar, this message translates to:
  /// **'هنقولك لما تبقى قريب من مكانك المفضل ☕'**
  String get nearbyTitle;

  /// No description provided for @nearbyBody.
  ///
  /// In ar, this message translates to:
  /// **'لما تعدّي جنب فرع من الأماكن اللي بتجمع فيها نقط، هيوصلك إشعار عشان متفوّتش النقط ولا المكافأة.'**
  String get nearbyBody;

  /// No description provided for @nearbyPoint1.
  ///
  /// In ar, this message translates to:
  /// **'إشعار واحد بالكتير في اليوم لكل مكان'**
  String get nearbyPoint1;

  /// No description provided for @nearbyPoint2.
  ///
  /// In ar, this message translates to:
  /// **'بس للأماكن اللي عندك فيها كارت، ووقت ما الفرع فاتح'**
  String get nearbyPoint2;

  /// No description provided for @nearbyPoint3.
  ///
  /// In ar, this message translates to:
  /// **'مش بنتتبّع مكانك: الموبايل بس بيعرف لما تقرب من فرع'**
  String get nearbyPoint3;

  /// No description provided for @nearbyEnable.
  ///
  /// In ar, this message translates to:
  /// **'فعّل الإشعارات'**
  String get nearbyEnable;

  /// No description provided for @nearbyNotNow.
  ///
  /// In ar, this message translates to:
  /// **'مش دلوقتي'**
  String get nearbyNotNow;

  /// No description provided for @nearbyAlwaysHint.
  ///
  /// In ar, this message translates to:
  /// **'في الخطوة الجاية اختار «السماح دايماً» عشان الإشعار يوصلك والتطبيق مقفول'**
  String get nearbyAlwaysHint;

  /// No description provided for @nearbyOn.
  ///
  /// In ar, this message translates to:
  /// **'إشعارات القرب شغالة ✅'**
  String get nearbyOn;

  /// No description provided for @nearbyOnBody.
  ///
  /// In ar, this message translates to:
  /// **'هنقولك لما تقرب من فرع من أماكنك.'**
  String get nearbyOnBody;

  /// No description provided for @nearbyDisable.
  ///
  /// In ar, this message translates to:
  /// **'إيقاف إشعارات القرب'**
  String get nearbyDisable;

  /// No description provided for @nearbyDeniedLocation.
  ///
  /// In ar, this message translates to:
  /// **'من غير اللوكيشن مش هنقدر نعرف إنك قريب. التطبيق شغال عادي، وتقدر تفعّلها بعدين من القائمة.'**
  String get nearbyDeniedLocation;

  /// No description provided for @nearbyDeniedAlways.
  ///
  /// In ar, this message translates to:
  /// **'محتاجين «السماح دايماً» عشان الإشعار يوصلك والتطبيق مقفول. تقدر تغيّرها من الإعدادات.'**
  String get nearbyDeniedAlways;

  /// No description provided for @nearbyOpenSettings.
  ///
  /// In ar, this message translates to:
  /// **'افتح الإعدادات'**
  String get nearbyOpenSettings;

  /// No description provided for @nearbyUnsupported.
  ///
  /// In ar, this message translates to:
  /// **'إشعارات القرب متاحة على تطبيق الموبايل بس'**
  String get nearbyUnsupported;

  /// No description provided for @nearbyMenu.
  ///
  /// In ar, this message translates to:
  /// **'إشعارات القرب'**
  String get nearbyMenu;

  /// No description provided for @privacyPolicy.
  ///
  /// In ar, this message translates to:
  /// **'سياسة الخصوصية'**
  String get privacyPolicy;

  /// No description provided for @deleteAccount.
  ///
  /// In ar, this message translates to:
  /// **'امسح حسابي'**
  String get deleteAccount;

  /// No description provided for @deleteAccountTitle.
  ///
  /// In ar, this message translates to:
  /// **'تمسح حسابك؟'**
  String get deleteAccountTitle;

  /// No description provided for @deleteAccountBody.
  ///
  /// In ar, this message translates to:
  /// **'هتتمسح كل كروتك وأختامك والمكافآت اللي لسه ماصرفتهاش، وصورتك وبياناتك. ده مالوش رجوع.'**
  String get deleteAccountBody;

  /// No description provided for @deleteAccountConfirm.
  ///
  /// In ar, this message translates to:
  /// **'امسح نهائياً'**
  String get deleteAccountConfirm;

  /// No description provided for @deleteAccountKeep.
  ///
  /// In ar, this message translates to:
  /// **'لأ، خليه'**
  String get deleteAccountKeep;

  /// No description provided for @deleteAccountDeleting.
  ///
  /// In ar, this message translates to:
  /// **'بنمسح حسابك…'**
  String get deleteAccountDeleting;

  /// No description provided for @deleteAccountDone.
  ///
  /// In ar, this message translates to:
  /// **'اتمسح حسابك. نتمنى نشوفك تاني 👋'**
  String get deleteAccountDone;

  /// No description provided for @deleteAccountOpenOrders.
  ///
  /// In ar, this message translates to:
  /// **'عندك طلب لسه شغال. استنى لما تستلمه أو الغيه، وبعدين امسح حسابك.'**
  String get deleteAccountOpenOrders;
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['ar', 'en'].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return AppLocalizationsAr();
    case 'en':
      return AppLocalizationsEn();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
