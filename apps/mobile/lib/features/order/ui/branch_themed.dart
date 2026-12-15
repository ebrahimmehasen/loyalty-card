import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../l10n/gen/app_localizations.dart';
import '../../../theme/app_theme.dart';
import '../../wallet/data/wallet_models.dart';
import '../../wallet/data/wallet_repository.dart';
import '../data/order_models.dart';
import '../data/order_repository.dart';

/// بيجيب الفرع والبراند بتاعه ويلبس الشاشة ثيم البراند.
class BranchThemed extends ConsumerWidget {
  const BranchThemed({super.key, required this.branchId, required this.builder});
  final String branchId;
  final Widget Function(BuildContext context, BranchSummary branch, BrandInfo brand) builder;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final branch = ref.watch(branchProvider(branchId));
    final brandId = branch.value?.brandId;
    final brand = brandId == null ? null : ref.watch(brandProvider(brandId)).value;

    if (branch.hasError || (branch.hasValue && branch.value == null)) {
      return Scaffold(appBar: AppBar(), body: Center(child: Text(AppLocalizations.of(context).loadError)));
    }
    if (brand == null || branch.value == null) {
      return Scaffold(appBar: AppBar(), body: const Center(child: CircularProgressIndicator()));
    }
    return Theme(
      data: AppTheme.build(Theme.of(context).brightness, brand: brand.theme),
      child: Builder(builder: (context) => builder(context, branch.value!, brand)),
    );
  }
}
