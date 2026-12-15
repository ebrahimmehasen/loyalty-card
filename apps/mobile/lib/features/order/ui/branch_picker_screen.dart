import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../l10n/gen/app_localizations.dart';
import '../../../theme/app_theme.dart';
import '../../../theme/brand_theme.dart';
import '../../../theme/tokens.g.dart';
import '../../../ui/brand_scope.dart';
import '../../stamp/data/location_service.dart';
import '../../wallet/data/wallet_repository.dart';
import '../data/order_models.dart';
import '../data/order_repository.dart';

/// مكان العميل (مرة واحدة للشاشة). null = مقدرناش نجيبه: نرتّب بالاسم.
final _myLocationProvider = FutureProvider.autoDispose<LatLng?>((ref) async {
  try {
    return await ref.watch(locationServiceProvider).current();
  } catch (_) {
    return null;
  }
});

/// اختيار الفرع للطلب: الأقرب الأول، والمقفول تحت.
class BranchPickerScreen extends ConsumerWidget {
  const BranchPickerScreen({super.key, this.brandId});

  /// لو جاي من كارت براند: فروع البراند ده بس
  final String? brandId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final p = context.palette;
    final text = Theme.of(context).textTheme;
    final branches = ref.watch(branchesProvider);
    final loc = ref.watch(_myLocationProvider);
    final now = cairoNow();

    return Scaffold(
      appBar: AppBar(title: Text(l.pickBranchTitle)),
      body: branches.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (_, _) => Center(child: Text(l.loadError)),
        data: (all) {
          final list = all.where((b) => brandId == null || b.brandId == brandId).toList();
          if (list.isEmpty) return Center(child: Text(l.noBranches, style: text.bodyLarge?.copyWith(color: p.muted)));

          final here = loc.value;
          double? dist(BranchSummary b) =>
              here == null ? null : Geolocator.distanceBetween(here.lat, here.lng, b.lat, b.lng);
          list.sort((a, b) {
            final open = (b.isOpenAt(now) ? 1 : 0) - (a.isOpenAt(now) ? 1 : 0);
            if (open != 0) return open;
            final da = dist(a), db = dist(b);
            if (da != null && db != null) return da.compareTo(db);
            return a.name.compareTo(b.name);
          });

          return ListView(
            padding: const EdgeInsets.fromLTRB(LcSpacing.lg, LcSpacing.sm, LcSpacing.lg, LcSpacing.x2xl),
            children: [
              Padding(
                padding: const EdgeInsets.only(bottom: LcSpacing.md),
                child: Row(
                  children: [
                    Icon(here == null ? Icons.location_off_rounded : Icons.near_me_rounded, size: 18, color: p.muted),
                    const SizedBox(width: LcSpacing.xs),
                    Expanded(
                      child: Text(
                        loc.isLoading ? l.stampLocating : (here == null ? l.pickBranchNoLocation : l.pickBranchNearest),
                        style: text.bodySmall?.copyWith(color: p.muted),
                      ),
                    ),
                  ],
                ),
              ),
              for (final b in list) ...[
                _BranchTile(branch: b, distance: dist(b), open: b.isOpenAt(now), hours: b.todayHours(now)),
                const SizedBox(height: LcSpacing.sm),
              ],
            ],
          );
        },
      ),
    );
  }
}

class _BranchTile extends ConsumerWidget {
  const _BranchTile({required this.branch, required this.distance, required this.open, required this.hours});
  final BranchSummary branch;
  final double? distance;
  final bool open;
  final ({String open, String close})? hours;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final text = Theme.of(context).textTheme;
    final p = context.palette;
    final brand = ref.watch(brandProvider(branch.brandId)).value;
    if (brand == null) return const SizedBox(height: 84);

    final d = distance;
    final distText = d == null ? null : (d < 1000 ? l.distanceM(d.round()) : l.distanceKm((d / 1000).toStringAsFixed(1)));

    return BrandScope(
      theme: brand.theme,
      child: Builder(builder: (context) {
        final b = context.brand;
        return Opacity(
          opacity: open ? 1 : 0.55,
          child: Material(
            color: p.surface,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(LcRadius.lg),
              side: BorderSide(color: p.border),
            ),
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              onTap: open ? () => context.push('/order/${branch.id}') : null,
              child: Padding(
                padding: const EdgeInsets.all(LcSpacing.md),
                child: Row(
                  children: [
                    Container(
                      width: 52,
                      height: 52,
                      clipBehavior: Clip.antiAlias,
                      decoration: BoxDecoration(color: b.primary, borderRadius: BorderRadius.circular(LcRadius.md)),
                      child: b.logoUrl == null
                          ? Icon(b.stampIcon.icon, color: b.onPrimary)
                          : Image.network(b.logoUrl!, fit: BoxFit.cover, errorBuilder: (_, _, _) => Icon(b.stampIcon.icon, color: b.onPrimary)),
                    ),
                    const SizedBox(width: LcSpacing.md),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('${brand.name} · ${branch.name}', style: text.titleSmall?.copyWith(fontWeight: FontWeight.w700)),
                          if (branch.address.isNotEmpty)
                            Text(branch.address, maxLines: 1, overflow: TextOverflow.ellipsis, style: text.bodySmall?.copyWith(color: p.muted)),
                          const SizedBox(height: 4),
                          Wrap(
                            spacing: LcSpacing.sm,
                            crossAxisAlignment: WrapCrossAlignment.center,
                            children: [
                              _Dot(color: open ? p.success : p.danger, label: open ? l.branchOpen : l.branchClosed),
                              if (hours != null)
                                Text(l.branchHoursToday(hours!.open, hours!.close), style: text.bodySmall?.copyWith(color: p.muted)),
                            ],
                          ),
                        ],
                      ),
                    ),
                    if (distText != null) ...[
                      const SizedBox(width: LcSpacing.sm),
                      Text(distText, style: text.labelLarge?.copyWith(color: p.muted)),
                    ],
                  ],
                ),
              ),
            ),
          ),
        );
      }),
    );
  }
}

class _Dot extends StatelessWidget {
  const _Dot({required this.color, required this.label});
  final Color color;
  final String label;

  @override
  Widget build(BuildContext context) => Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(width: 8, height: 8, decoration: BoxDecoration(color: color, shape: BoxShape.circle)),
          const SizedBox(width: 4),
          Text(label, style: Theme.of(context).textTheme.bodySmall?.copyWith(color: color, fontWeight: FontWeight.w600)),
        ],
      );
}
