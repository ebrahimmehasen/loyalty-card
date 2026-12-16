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
  String get termsNote => 'By continuing you agree to the Privacy Policy';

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
  String get backHome => 'Back home';

  @override
  String get scan => 'Scan';

  @override
  String get scanTitle => 'Scan the QR';

  @override
  String get scanHint => 'Point the camera at the branch QR at the counter';

  @override
  String get scanInvalid => 'This isn\'t one of our branch QR codes';

  @override
  String get flash => 'Flash';

  @override
  String get cameraDeniedTitle => 'Camera needed 📷';

  @override
  String get cameraDeniedBody => 'Allow camera access to scan the QR';

  @override
  String get stampLocating => 'Checking you\'re at the branch…';

  @override
  String get stampStamping => 'Stamping your card…';

  @override
  String get stampSuccessTitle => 'Card stamped ☕';

  @override
  String stampWelcome(String brand) {
    return 'Welcome to $brand! This is your first stamp';
  }

  @override
  String stampRemaining(int count, String reward) {
    return '$count more for $reward';
  }

  @override
  String get rewardTitle => 'Congrats 🎉';

  @override
  String rewardBody(String reward, String brand) {
    return 'Card complete! Your $reward is waiting at $brand';
  }

  @override
  String get rewardHint => 'Ask the cashier to redeem it';

  @override
  String get done => 'Done';

  @override
  String get tryAgain => 'Try again';

  @override
  String get openSettings => 'Open settings';

  @override
  String get allow => 'Allow';

  @override
  String get errTooFarTitle => 'You need to be inside the branch 📍';

  @override
  String errTooFarBody(int meters, String branch) {
    return 'You\'re about $meters m from $branch. Get closer and try again.';
  }

  @override
  String get errTooFarBodyShort => 'Get closer to the branch and try again.';

  @override
  String get errAlreadyTodayTitle => 'Already stamped today ☕';

  @override
  String errAlreadyTodayBody(String brand) {
    return 'You can get one stamp a day at $brand. See you tomorrow! 😊';
  }

  @override
  String get errBranchInactiveTitle =>
      'This branch isn\'t stamping cards right now 🔒';

  @override
  String get errBranchInactiveBody => 'Try another branch, or ask the cashier.';

  @override
  String get errInvalidQrTitle => 'This code doesn\'t work 🔍';

  @override
  String get errInvalidQrBody =>
      'Make sure it\'s the branch QR, or ask the cashier for the new one.';

  @override
  String get errLocationOffTitle => 'Turn on location 📡';

  @override
  String get errLocationOffBody =>
      'We need to confirm you\'re inside the branch.';

  @override
  String get errLocationDeniedTitle => 'Allow location access 📍';

  @override
  String get errLocationDeniedBody =>
      'Only used while scanning, to confirm you\'re at the branch.';

  @override
  String get errLocationTimeoutTitle => 'Couldn\'t find your location';

  @override
  String get errLocationTimeoutBody =>
      'Move near a window or open space and try again.';

  @override
  String get errNetworkTitle => 'No internet 📶';

  @override
  String get errNetworkBody => 'Check your connection and try again.';

  @override
  String get errGenericTitle => 'Something went wrong';

  @override
  String get errGenericBody => 'Try again in a bit.';

  @override
  String rewardReadyOnCard(String reward) {
    return '🎉 Ready: $reward';
  }

  @override
  String get walletTitle => 'My cards';

  @override
  String walletCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count cards',
      one: '1 card',
    );
    return '$_temp0';
  }

  @override
  String get useReward => 'Use reward';

  @override
  String get redeemTitle => 'Show this to the cashier';

  @override
  String redeemBody(String reward) {
    return 'The cashier scans it to give you $reward';
  }

  @override
  String redeemExpiresIn(String time) {
    return 'Code valid for $time';
  }

  @override
  String get redeemExpired => 'This code has expired';

  @override
  String get redeemNewCode => 'Get a new code';

  @override
  String get redeemDoneTitle => 'Enjoy ☕';

  @override
  String redeemDoneBody(String reward) {
    return '$reward redeemed. Your card starts over';
  }

  @override
  String get redeemNotEnough => 'Not enough stamps for the reward yet';

  @override
  String get historyTitle => 'Visit history';

  @override
  String get historyEmpty => 'No visits yet';

  @override
  String get visitScan => 'Scan at branch';

  @override
  String get visitOrder => 'In-app order';

  @override
  String get visitManual => 'Stamp by cashier';

  @override
  String get visitRedeem => 'Reward redeemed';

  @override
  String get statStamps => 'Total stamps';

  @override
  String get statRewards => 'Rewards redeemed';

  @override
  String get statSince => 'Member since';

  @override
  String get rewardReadyBanner => 'Your reward is ready! 🎉';

  @override
  String rewardReadyBannerBody(String reward, String brand) {
    return '$reward is waiting at any $brand branch';
  }

  @override
  String get loadError => 'Couldn\'t load data';

  @override
  String get orderCta => 'Order online';

  @override
  String orderFrom(String brand) {
    return 'Order from $brand';
  }

  @override
  String get pickBranchTitle => 'Choose a branch';

  @override
  String get pickBranchNearest => 'Nearest first';

  @override
  String get pickBranchNoLocation =>
      'Turn on location to sort branches by distance';

  @override
  String get branchOpen => 'Open';

  @override
  String get branchClosed => 'Closed now';

  @override
  String branchHoursToday(String open, String close) {
    return 'Today $open–$close';
  }

  @override
  String distanceKm(String km) {
    return '$km km';
  }

  @override
  String distanceM(int m) {
    return '$m m';
  }

  @override
  String get noBranches => 'No branches available right now';

  @override
  String get menuDoublePoints => '2× points';

  @override
  String get menuDoublePointsHint =>
      'Order in the app and earn 2 points instead of 1';

  @override
  String get itemUnavailable => 'Unavailable';

  @override
  String get addToCart => 'Add';

  @override
  String get menuEmpty => 'The menu isn\'t ready yet';

  @override
  String get cartView => 'View cart';

  @override
  String cartItems(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count items',
      one: '1 item',
    );
    return '$_temp0';
  }

  @override
  String get cartTitle => 'Cart';

  @override
  String get cartItemNote => 'Note for this item (optional)';

  @override
  String get cartNotes => 'Notes for the branch';

  @override
  String get cartNotesHint => 'e.g. I\'ll pick it up in 15 minutes';

  @override
  String get cartTotal => 'Total';

  @override
  String get payOnPickup => 'Pay on pickup 💵';

  @override
  String get confirmOrder => 'Place order';

  @override
  String get cartEmpty => 'Your cart is empty';

  @override
  String pointsOnOrder(int points) {
    return 'You\'ll earn $points points when you pick it up';
  }

  @override
  String get errBranchClosedTitle => 'The branch is closed now 🌙';

  @override
  String get errBranchClosedBody =>
      'Order during opening hours, or pick another branch';

  @override
  String errItemUnavailable(String items) {
    return '$items sold out, we removed it from your cart';
  }

  @override
  String get errTooManyOpen =>
      'You still have open orders. Wait for them to finish first';

  @override
  String get orderTitle => 'Your order';

  @override
  String orderNumber(String code) {
    return 'Order #$code';
  }

  @override
  String get statusPending => 'Sent to branch';

  @override
  String get statusPendingHint => 'Waiting for the branch to accept';

  @override
  String get statusAccepted => 'Preparing';

  @override
  String get statusAcceptedHint => 'The branch is preparing your order';

  @override
  String get statusReady => 'Ready';

  @override
  String statusReadyHint(String branch) {
    return 'Pick it up at $branch';
  }

  @override
  String get statusCompleted => 'Picked up';

  @override
  String get statusCompletedHint => 'Enjoy 😋';

  @override
  String get statusCancelled => 'Order cancelled';

  @override
  String get statusCancelledHint => 'You can order again any time';

  @override
  String get cancelOrder => 'Cancel order';

  @override
  String get cancelConfirm => 'Are you sure you want to cancel?';

  @override
  String get keepOrder => 'No, keep it';

  @override
  String pointsAdded(int points, String brand) {
    return '+$points points added to your $brand card 🎉';
  }

  @override
  String get viewCard => 'View card';

  @override
  String activeOrder(String branch) {
    return 'Your order from $branch';
  }

  @override
  String get orderItemsTitle => 'Items';

  @override
  String get ok => 'OK';

  @override
  String get view => 'View';

  @override
  String get nearbyTitle =>
      'We\'ll let you know when you\'re near your favorite place ☕';

  @override
  String get nearbyBody =>
      'When you pass by a branch of a place where you collect points, you\'ll get a heads-up so you don\'t miss points or rewards.';

  @override
  String get nearbyPoint1 => 'At most one notification a day per place';

  @override
  String get nearbyPoint2 =>
      'Only for places where you have a card, while the branch is open';

  @override
  String get nearbyPoint3 =>
      'We don\'t track you: your phone only knows when you\'re near a branch';

  @override
  String get nearbyEnable => 'Turn on notifications';

  @override
  String get nearbyNotNow => 'Not now';

  @override
  String get nearbyAlwaysHint =>
      'Next, choose \"Allow all the time\" so it works when the app is closed';

  @override
  String get nearbyOn => 'Nearby notifications are on ✅';

  @override
  String get nearbyOnBody =>
      'We\'ll let you know when you\'re near one of your places.';

  @override
  String get nearbyDisable => 'Turn off nearby notifications';

  @override
  String get nearbyDeniedLocation =>
      'Without location we can\'t tell you\'re nearby. The app works as usual, and you can turn this on later from the menu.';

  @override
  String get nearbyDeniedAlways =>
      'We need \"Allow all the time\" to notify you when the app is closed. You can change it in Settings.';

  @override
  String get nearbyOpenSettings => 'Open settings';

  @override
  String get nearbyUnsupported =>
      'Nearby notifications are only available in the mobile app';

  @override
  String get nearbyMenu => 'Nearby notifications';

  @override
  String get privacyPolicy => 'Privacy policy';

  @override
  String get deleteAccount => 'Delete my account';

  @override
  String get deleteAccountTitle => 'Delete your account?';

  @override
  String get deleteAccountBody =>
      'All your cards, stamps and unredeemed rewards, your photo and your details will be deleted. This can\'t be undone.';

  @override
  String get deleteAccountConfirm => 'Delete permanently';

  @override
  String get deleteAccountKeep => 'Keep it';

  @override
  String get deleteAccountDeleting => 'Deleting your account…';

  @override
  String get deleteAccountDone =>
      'Your account was deleted. Hope to see you again 👋';

  @override
  String get deleteAccountOpenOrders =>
      'You have an order in progress. Wait until you pick it up or cancel it, then delete your account.';
}
