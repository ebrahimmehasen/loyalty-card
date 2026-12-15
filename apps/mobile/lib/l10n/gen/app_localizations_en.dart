// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appName => 'Loyalty Card';

  @override
  String get phoneTitle => 'Welcome 👋';

  @override
  String get phoneSubtitle =>
      'Enter your mobile number and we\'ll text you a code';

  @override
  String get phoneLabel => 'Mobile number';

  @override
  String get phoneHint => '010 0000 0000';

  @override
  String get phoneInvalid =>
      'Enter 11 digits starting with 010, 011, 012 or 015';

  @override
  String get sendCode => 'Send code';

  @override
  String get termsNote =>
      'By continuing you agree to the Terms and Privacy Policy';

  @override
  String get otpTitle => 'Enter the code';

  @override
  String get otpSubtitle => 'We sent a 6-digit code to';

  @override
  String get verify => 'Verify';

  @override
  String resendIn(int seconds) {
    return 'You can request a new code in ${seconds}s';
  }

  @override
  String get resend => 'Resend code';

  @override
  String get codeResent => 'New code sent';

  @override
  String get changeNumber => 'Change number';

  @override
  String get profileTitle => 'Let\'s get to know you';

  @override
  String get profileSubtitle => 'Your name and photo appear on your cards';

  @override
  String get nameLabel => 'Name';

  @override
  String get nameHint => 'Your name';

  @override
  String get nameRequired => 'Enter your name to continue';

  @override
  String get nameTooLong => 'Name must be under 60 characters';

  @override
  String get addPhoto => 'Add photo';

  @override
  String get photoOptional => 'Optional';

  @override
  String get changePhoto => 'Change photo';

  @override
  String get removePhoto => 'Remove photo';

  @override
  String get camera => 'Camera';

  @override
  String get gallery => 'Gallery';

  @override
  String get cropTitle => 'Adjust photo';

  @override
  String get cropDone => 'Done';

  @override
  String get notificationsOptIn =>
      'Send me offers and let me know when I\'m near my favorite places ☕';

  @override
  String get finish => 'Let\'s go';

  @override
  String get errInvalidCode => 'Wrong code, check it and try again';

  @override
  String get errCodeExpired => 'The code expired, request a new one';

  @override
  String get errTooManyRequests =>
      'Too many attempts, wait a bit and try again';

  @override
  String get errNetwork => 'No internet connection, check it and try again';

  @override
  String get errInvalidPhone => 'This number isn\'t valid';

  @override
  String get errQuota => 'We can\'t send messages right now, try again later';

  @override
  String get errSessionExpired =>
      'Session expired, go back and request a new code';

  @override
  String get errUpload =>
      'Couldn\'t upload the photo. Try again or continue without it';

  @override
  String get errSaveProfile => 'Couldn\'t save your details, try again';

  @override
  String get errUnknown => 'Something went wrong, try again';

  @override
  String homeGreeting(String name) {
    return 'Hi $name 👋';
  }

  @override
  String get homeEmptyTitle => 'No cards yet';

  @override
  String get homeEmptyBody => 'Scan any branch QR to start collecting stamps';

  @override
  String get signOut => 'Sign out';

  @override
  String get designSystem => 'Design system';

  @override
  String get pendingStampTitle => 'Branch code received';

  @override
  String get pendingStampBody =>
      'Stamping your card will work here in the next update';

  @override
  String get backHome => 'Back home';
}
