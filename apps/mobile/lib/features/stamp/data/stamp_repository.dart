import 'package:cloud_functions/cloud_functions.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/firebase_init.dart';
import '../../../theme/brand_theme.dart';

/// أكواد الأخطاء اللي بترجع من stampCard (functions/src/stamp/stampCard.ts)
enum StampFailureCode { tooFar, alreadyToday, branchInactive, invalidQr, profileRequired, unauthenticated, network, unknown }

class StampFailure implements Exception {
  const StampFailure(this.code, [this.details = const {}]);
  final StampFailureCode code;
  final Map<String, dynamic> details;

  int? get distanceMeters => (details['distanceMeters'] as num?)?.toInt();
  String? get branchName => details['branchName'] as String?;
  String? get brandName => details['brandName'] as String?;

  static StampFailureCode _parse(String? code) => switch (code) {
        'TOO_FAR' => StampFailureCode.tooFar,
        'ALREADY_TODAY' => StampFailureCode.alreadyToday,
        'BRANCH_INACTIVE' => StampFailureCode.branchInactive,
        'INVALID_QR' => StampFailureCode.invalidQr,
        'PROFILE_REQUIRED' => StampFailureCode.profileRequired,
        'UNAUTHENTICATED' => StampFailureCode.unauthenticated,
        _ => StampFailureCode.unknown,
      };

  factory StampFailure.fromFunctions(FirebaseFunctionsException e) {
    if (e.code == 'unavailable' || e.code == 'deadline-exceeded') return const StampFailure(StampFailureCode.network);
    final details = e.details is Map ? Map<String, dynamic>.from(e.details as Map) : <String, dynamic>{};
    return StampFailure(_parse(details['code'] as String? ?? e.message), details);
  }
}

class StampResult {
  const StampResult({
    required this.cardId,
    required this.brandName,
    required this.branchName,
    required this.stamps,
    required this.stampsRequired,
    required this.rewardTitle,
    required this.rewardUnlocked,
    required this.isNewCard,
    required this.theme,
  });

  final String cardId;
  final String brandName;
  final String branchName;
  final int stamps;
  final int stampsRequired;
  final String rewardTitle;
  final bool rewardUnlocked;
  final bool isNewCard;
  final BrandTheme theme;

  int get remaining => (stampsRequired - stamps).clamp(0, stampsRequired);

  factory StampResult.fromMap(Map<String, dynamic> m) => StampResult(
        cardId: m['cardId'] as String,
        brandName: m['brandName'] as String? ?? '',
        branchName: m['branchName'] as String? ?? '',
        stamps: (m['stamps'] as num).toInt(),
        stampsRequired: (m['stampsRequired'] as num).toInt(),
        rewardTitle: m['rewardTitle'] as String? ?? '',
        rewardUnlocked: m['rewardUnlocked'] as bool? ?? false,
        isNewCard: m['isNewCard'] as bool? ?? false,
        theme: BrandTheme.fromMap(Map<String, dynamic>.from(m['theme'] as Map? ?? const {})),
      );
}

class StampRepository {
  StampRepository(this._functions);
  final FirebaseFunctions _functions;

  Future<StampResult> stamp({required String qrToken, required double lat, required double lng}) async {
    try {
      final res = await _functions
          .httpsCallable('stampCard', options: HttpsCallableOptions(timeout: const Duration(seconds: 20)))
          .call<Map<String, dynamic>>({'qrToken': qrToken, 'lat': lat, 'lng': lng});
      return StampResult.fromMap(Map<String, dynamic>.from(res.data));
    } on FirebaseFunctionsException catch (e) {
      throw StampFailure.fromFunctions(e);
    }
  }
}

final stampRepositoryProvider = Provider((_) => StampRepository(appFunctions()));
