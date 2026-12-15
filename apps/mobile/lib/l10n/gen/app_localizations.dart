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
  /// **'بالمتابعة، إنت موافق على الشروط وسياسة الخصوصية'**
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

  /// No description provided for @pendingStampTitle.
  ///
  /// In ar, this message translates to:
  /// **'استلمنا كود الفرع'**
  String get pendingStampTitle;

  /// No description provided for @pendingStampBody.
  ///
  /// In ar, this message translates to:
  /// **'تعليم الكارت هيشتغل هنا في التحديث الجاي'**
  String get pendingStampBody;

  /// No description provided for @backHome.
  ///
  /// In ar, this message translates to:
  /// **'رجوع للرئيسية'**
  String get backHome;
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
