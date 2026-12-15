import 'dart:math' as math;

import 'package:audioplayers/audioplayers.dart';
import 'package:confetti/confetti.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../l10n/gen/app_localizations.dart';
import '../../../theme/app_theme.dart';
import '../../../theme/brand_theme.dart';
import '../../../theme/tokens.g.dart';
import '../../../ui/brand_scope.dart';
import '../data/wallet_models.dart';
import '../data/wallet_repository.dart';
import 'wallet_card.dart';

/// تفاصيل الكارت: الكارت نفسه (Realtime)، المكافأة، الأرقام، وسجل الزيارات.
class CardDetailsScreen extends ConsumerWidget {
  const CardDetailsScreen({super.key, required this.cardId});
  final String cardId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final entry = ref.watch(walletEntryProvider(cardId));
    final l = AppLocalizations.of(context);

    return entry.when(
      loading: () => Scaffold(appBar: AppBar(), body: const Center(child: CircularProgressIndicator())),
      error: (_, _) => Scaffold(appBar: AppBar(), body: Center(child: Text(l.loadError))),
      data: (e) {
        if (e == null) return Scaffold(appBar: AppBar(), body: Center(child: Text(l.loadError)));
        // الشاشة كلها بثيم البراند (الأزرار والألوان)
        return Theme(
          data: AppTheme.build(Theme.of(context).brightness, brand: e.brand.theme),
          child: _Details(entry: e),
        );
      },
    );
  }
}

class _Details extends ConsumerStatefulWidget {
  const _Details({required this.entry});
  final WalletEntry entry;

  @override
  ConsumerState<_Details> createState() => _DetailsState();
}

class _DetailsState extends ConsumerState<_Details> with SingleTickerProviderStateMixin {
  late final AnimationController _landing = AnimationController(vsync: this, duration: const Duration(milliseconds: 900));
  late final ConfettiController _confetti = ConfettiController(duration: const Duration(seconds: 2));
  final _player = AudioPlayer();
  int? _landingIndex;
  bool _thud = false;

  @override
  void initState() {
    super.initState();
    _landing.addListener(() {
      if (!_thud && _landing.value >= 0.55) {
        _thud = true;
        HapticFeedback.heavyImpact();
        _play('sounds/stamp.wav');
      }
    });
    _landing.addStatusListener((s) {
      if (s == AnimationStatus.completed && mounted) setState(() => _landingIndex = null);
    });
  }

  /// الكارت اتحدّث Realtime (ختم من طلب مثلاً): الختم الجديد ينزل قدّام العميل
  @override
  void didUpdateWidget(_Details old) {
    super.didUpdateWidget(old);
    final before = old.entry.card.stamps;
    final now = widget.entry.card.stamps;
    if (now > before && widget.entry.shownStamps > 0) {
      setState(() => _landingIndex = widget.entry.shownStamps - 1);
      _thud = false;
      _landing.forward(from: 0).then((_) {
        final req = widget.entry.required;
        if (before < req && now >= req && mounted) {
          _confetti.play();
          _play('sounds/reward.wav');
        }
      });
    }
  }

  Future<void> _play(String asset) async {
    try {
      await _player.play(AssetSource(asset), volume: 0.6);
    } catch (_) {}
  }

  @override
  void dispose() {
    _landing.dispose();
    _confetti.dispose();
    _player.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final e = widget.entry;
    final l = AppLocalizations.of(context);
    final text = Theme.of(context).textTheme;
    final p = context.palette;
    final b = context.brand;

    return Scaffold(
      appBar: AppBar(title: Text(e.brand.name)),
      body: Stack(
        children: [
          CustomScrollView(
            slivers: [
              SliverPadding(
                padding: const EdgeInsets.fromLTRB(LcSpacing.lg, LcSpacing.sm, LcSpacing.lg, 0),
                sliver: SliverList.list(
                  children: [
                    WalletCard(entry: e, landing: _landingIndex == null ? null : _landing, landingIndex: _landingIndex),
                    const SizedBox(height: LcSpacing.lg),
                    if (e.rewardReady) ...[
                      _RewardReady(entry: e),
                      const SizedBox(height: LcSpacing.lg),
                    ],
                    _Stats(entry: e),
                    const SizedBox(height: LcSpacing.md),
                    OutlinedButton.icon(
                      onPressed: () => context.push('/order?brand=${e.brand.id}'),
                      style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(48)),
                      icon: const Icon(Icons.bolt_rounded),
                      label: Text('${l.orderFrom(e.brand.name)} · ${l.menuDoublePoints}'),
                    ),
                    const SizedBox(height: LcSpacing.xl),
                    Text(l.historyTitle, style: text.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                    const SizedBox(height: LcSpacing.sm),
                  ],
                ),
              ),
              _History(brandId: e.brand.id),
              const SliverToBoxAdapter(child: SizedBox(height: LcSpacing.x3xl)),
            ],
          ),
          Align(
            alignment: Alignment.topCenter,
            child: ConfettiWidget(
              confettiController: _confetti,
              blastDirection: math.pi / 2,
              blastDirectionality: BlastDirectionality.explosive,
              emissionFrequency: 0.06,
              numberOfParticles: 24,
              gravity: 0.25,
              colors: [b.primary, b.accent, p.success, Colors.white],
            ),
          ),
        ],
      ),
    );
  }
}

class _RewardReady extends StatelessWidget {
  const _RewardReady({required this.entry});
  final WalletEntry entry;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final text = Theme.of(context).textTheme;
    final b = context.brand;
    return Container(
      padding: const EdgeInsets.all(LcSpacing.lg),
      decoration: BoxDecoration(
        color: b.accent.withValues(alpha: 0.16),
        borderRadius: BorderRadius.circular(LcRadius.lg),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(l.rewardReadyBanner, style: text.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
          const SizedBox(height: LcSpacing.xs),
          Text(
            l.rewardReadyBannerBody(entry.brand.rewardTitle, entry.brand.name),
            style: text.bodyMedium?.copyWith(color: context.palette.muted),
          ),
          const SizedBox(height: LcSpacing.md),
          FilledButton.icon(
            onPressed: () => context.push('/card/${entry.card.id}/redeem'),
            icon: const Icon(Icons.qr_code_2_rounded),
            label: Text(l.useReward),
          ),
        ],
      ),
    );
  }
}

class _Stats extends StatelessWidget {
  const _Stats({required this.entry});
  final WalletEntry entry;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final c = entry.card;
    return Row(
      children: [
        Expanded(child: _Stat(value: '${c.totalStampsEver}', label: l.statStamps)),
        const SizedBox(width: LcSpacing.sm),
        Expanded(child: _Stat(value: '${c.rewardsRedeemed}', label: l.statRewards)),
        const SizedBox(width: LcSpacing.sm),
        Expanded(
          child: _Stat(value: c.joinedAt == null ? '—' : formatDay(context, c.joinedAt!), label: l.statSince, small: true),
        ),
      ],
    );
  }
}

class _Stat extends StatelessWidget {
  const _Stat({required this.value, required this.label, this.small = false});
  final String value;
  final String label;
  final bool small;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final p = context.palette;
    return Container(
      height: 76,
      padding: const EdgeInsets.symmetric(horizontal: LcSpacing.sm, vertical: LcSpacing.sm),
      decoration: BoxDecoration(
        color: p.surface,
        borderRadius: BorderRadius.circular(LcRadius.md),
        border: Border.all(color: p.border),
      ),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          FittedBox(
            child: Text(
              value,
              style: (small ? text.titleSmall : text.titleLarge)?.copyWith(fontWeight: FontWeight.w700, color: context.brand.primary),
            ),
          ),
          const SizedBox(height: 2),
          Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: text.bodySmall?.copyWith(color: p.muted)),
        ],
      ),
    );
  }
}

class _History extends ConsumerWidget {
  const _History({required this.brandId});
  final String brandId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final p = context.palette;
    final history = ref.watch(historyProvider(brandId));

    return history.when(
      loading: () => const SliverToBoxAdapter(
        child: Padding(padding: EdgeInsets.all(LcSpacing.xl), child: Center(child: CircularProgressIndicator())),
      ),
      error: (_, _) => SliverToBoxAdapter(child: Center(child: Text(l.loadError))),
      data: (events) => events.isEmpty
          ? SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.all(LcSpacing.xl),
                child: Text(l.historyEmpty, textAlign: TextAlign.center, style: TextStyle(color: p.muted)),
              ),
            )
          : SliverPadding(
              padding: const EdgeInsets.symmetric(horizontal: LcSpacing.lg),
              sliver: SliverList.separated(
                itemCount: events.length,
                separatorBuilder: (_, _) => Divider(height: 1, color: p.border),
                itemBuilder: (context, i) => _VisitTile(event: events[i]),
              ),
            ),
    );
  }
}

class _VisitTile extends StatelessWidget {
  const _VisitTile({required this.event});
  final VisitEvent event;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final text = Theme.of(context).textTheme;
    final p = context.palette;
    final b = context.brand;

    final (IconData icon, String label) = switch (event.type) {
      VisitType.scan => (Icons.qr_code_scanner_rounded, l.visitScan),
      VisitType.order => (Icons.shopping_bag_rounded, l.visitOrder),
      VisitType.manual => (Icons.approval_rounded, l.visitManual),
      VisitType.redeem => (Icons.redeem_rounded, l.visitRedeem),
    };
    final redeem = event.type == VisitType.redeem;
    final when = event.at == null ? '' : '${formatDay(context, event.at!)} · ${formatTime(context, event.at!)}';

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: LcSpacing.md),
      child: Row(
        children: [
          CircleAvatar(
            radius: 20,
            backgroundColor: redeem ? b.accent.withValues(alpha: 0.2) : p.surfaceMuted,
            child: Icon(icon, size: 20, color: redeem ? b.primary : p.muted),
          ),
          const SizedBox(width: LcSpacing.md),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  event.branchName.isEmpty ? label : '$label · ${event.branchName}',
                  style: text.bodyLarge?.copyWith(fontWeight: FontWeight.w500),
                ),
                if (when.isNotEmpty) Text(when, style: text.bodySmall?.copyWith(color: p.muted)),
              ],
            ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(
              color: redeem ? p.surfaceMuted : b.accent.withValues(alpha: 0.28),
              borderRadius: BorderRadius.circular(LcRadius.full),
            ),
            child: Text(
              event.type == VisitType.order ? '×2' : (event.points > 0 ? '+${event.points}' : '${event.points}'),
              textDirection: TextDirection.ltr,
              style: text.labelLarge?.copyWith(fontWeight: FontWeight.w700, color: redeem ? p.muted : p.text),
            ),
          ),
        ],
      ),
    );
  }
}
