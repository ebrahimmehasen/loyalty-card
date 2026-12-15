import 'package:cloud_firestore/cloud_firestore.dart';

import '../../../theme/brand_theme.dart';

/// cards/{brandId}_{uid}: الكارت بتاع العميل في براند (الكتابة من الـ Functions بس).
class LoyaltyCard {
  const LoyaltyCard({
    required this.id,
    required this.brandId,
    required this.stamps,
    required this.totalStampsEver,
    required this.rewardsRedeemed,
    required this.customerName,
    this.customerPhotoUrl,
    this.lastStampAt,
    this.joinedAt,
  });

  final String id;
  final String brandId;
  final int stamps;
  final int totalStampsEver;
  final int rewardsRedeemed;
  final String customerName;
  final String? customerPhotoUrl;
  final DateTime? lastStampAt;
  final DateTime? joinedAt;

  factory LoyaltyCard.fromDoc(DocumentSnapshot<Map<String, dynamic>> d) {
    final m = d.data() ?? const {};
    return LoyaltyCard(
      id: d.id,
      brandId: m['brandId'] as String? ?? '',
      stamps: (m['stamps'] as num?)?.toInt() ?? 0,
      totalStampsEver: (m['totalStampsEver'] as num?)?.toInt() ?? 0,
      rewardsRedeemed: (m['rewardsRedeemed'] as num?)?.toInt() ?? 0,
      customerName: m['customerName'] as String? ?? '',
      customerPhotoUrl: m['customerPhotoUrl'] as String?,
      lastStampAt: (m['lastStampAt'] as Timestamp?)?.toDate(),
      joinedAt: (m['joinedAt'] as Timestamp?)?.toDate(),
    );
  }
}

/// الحاجات اللي الكارت محتاجها من brands/{brandId}.
class BrandInfo {
  const BrandInfo({
    required this.id,
    required this.name,
    required this.theme,
    required this.stampsRequired,
    required this.rewardTitle,
  });

  final String id;
  final String name;
  final BrandTheme theme;
  final int stampsRequired;
  final String rewardTitle;

  factory BrandInfo.fromDoc(DocumentSnapshot<Map<String, dynamic>> d) {
    final m = d.data() ?? const {};
    final reward = Map<String, dynamic>.from(m['reward'] as Map? ?? const {});
    return BrandInfo(
      id: d.id,
      name: m['name'] as String? ?? '',
      theme: BrandTheme.fromMap(Map<String, dynamic>.from(m['theme'] as Map? ?? const {}), logoUrl: m['logo'] as String?),
      stampsRequired: (reward['stampsRequired'] as num?)?.toInt() ?? 10,
      rewardTitle: reward['rewardTitle'] as String? ?? '',
    );
  }
}

/// كارت + البراند بتاعه: كل اللي الشاشة محتاجاه.
class WalletEntry {
  const WalletEntry(this.card, this.brand);
  final LoyaltyCard card;
  final BrandInfo brand;

  int get required => brand.stampsRequired;
  bool get rewardReady => card.stamps >= required;
  int get remaining => (required - card.stamps).clamp(0, required);

  /// اللي بيترسم على الكارت (لو عنده أختام زيادة على المطلوب بتتعرض لما يصرف)
  int get shownStamps => card.stamps > required ? required : card.stamps;
}

enum VisitType { scan, order, manual, redeem }

class VisitEvent {
  const VisitEvent({required this.id, required this.type, required this.points, required this.branchName, this.at});

  final String id;
  final VisitType type;
  final int points;
  final String branchName;
  final DateTime? at;

  factory VisitEvent.fromDoc(DocumentSnapshot<Map<String, dynamic>> d) {
    final m = d.data() ?? const {};
    return VisitEvent(
      id: d.id,
      type: switch (m['type']) {
        'order' => VisitType.order,
        'manual' => VisitType.manual,
        'redeem' => VisitType.redeem,
        _ => VisitType.scan,
      },
      points: (m['points'] as num?)?.toInt() ?? 0,
      branchName: m['branchName'] as String? ?? '',
      at: (m['createdAt'] as Timestamp?)?.toDate(),
    );
  }
}
