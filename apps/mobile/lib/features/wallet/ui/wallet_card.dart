import 'package:material_ui/material_ui.dart';

import '../../../ui/brand_scope.dart';
import '../../../ui/stamp_card_preview.dart';
import '../data/wallet_models.dart';

/// الكارت بثيم البراند جوه Hero (المحفظة ↔ التفاصيل).
class WalletCard extends StatelessWidget {
  const WalletCard({super.key, required this.entry, this.landing, this.landingIndex});
  final WalletEntry entry;
  final Animation<double>? landing;
  final int? landingIndex;

  static String heroTag(String cardId) => 'card-$cardId';

  @override
  Widget build(BuildContext context) {
    return Hero(
      tag: heroTag(entry.card.id),
      child: BrandScope(
        theme: entry.brand.theme,
        child: StampCardPreview(
          brandName: entry.brand.name,
          customerName: entry.card.customerName,
          customerPhotoUrl: entry.card.customerPhotoUrl,
          stamps: entry.shownStamps,
          required: entry.required,
          rewardTitle: entry.brand.rewardTitle,
          landing: landing,
          landingIndex: landingIndex,
        ),
      ),
    );
  }
}
