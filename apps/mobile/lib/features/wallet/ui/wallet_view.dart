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

/// المحفظة: الكروت فوق بعض زي Wallet، آخر كارت اتعلّم قدّام ومفتوح.
class WalletView extends ConsumerWidget {
  const WalletView({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final wallet = ref.watch(walletProvider);
    return wallet.when(
      loading: () => const _WalletSkeleton(),
      error: (_, _) => _Message(icon: Icons.cloud_off_rounded, title: AppLocalizations.of(context).loadError),
      data: (entries) => entries.isEmpty ? const _Empty() : _Stack(entries: entries),
    );
  }
}

class _Stack extends StatelessWidget {
  const _Stack({required this.entries});
  final List<WalletEntry> entries;

  /// الجزء الظاهر من كل كارت ورا التاني (الهيدر: اللوجو والاسم والعدّاد)
  static const _peek = 72.0;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final text = Theme.of(context).textTheme;
    final ready = entries.where((e) => e.rewardReady).toList();
    // الأحدث آخر واحد في الـ Stack = قدّام ومفتوح
    final ordered = entries.reversed.toList();

    return ListView(
      padding: const EdgeInsets.fromLTRB(LcSpacing.lg, LcSpacing.sm, LcSpacing.lg, 120),
      children: [
        Padding(
          padding: const EdgeInsets.only(bottom: LcSpacing.md, right: LcSpacing.xs, left: LcSpacing.xs),
          child: Row(
            children: [
              Text(l.walletTitle, style: text.titleLarge),
              const SizedBox(width: LcSpacing.sm),
              Text(l.walletCount(entries.length), style: text.bodyMedium?.copyWith(color: context.palette.muted)),
            ],
          ),
        ),
        for (final e in ready) ...[
          _RewardBanner(entry: e),
          const SizedBox(height: LcSpacing.md),
        ],
        LayoutBuilder(builder: (context, c) {
          final cardH = c.maxWidth / 1.6;
          return SizedBox(
            height: cardH + _peek * (ordered.length - 1),
            child: Stack(
              children: [
                for (var i = 0; i < ordered.length; i++)
                  Positioned(
                    top: _peek * i,
                    left: 0,
                    right: 0,
                    child: _Tappable(entry: ordered[i]),
                  ),
              ],
            ),
          );
        }),
      ],
    );
  }
}

class _Tappable extends StatelessWidget {
  const _Tappable({required this.entry});
  final WalletEntry entry;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    return Semantics(
      button: true,
      label: '${entry.brand.name}: ${entry.rewardReady ? l.rewardReadyBanner : l.stampRemaining(entry.remaining, entry.brand.rewardTitle)}',
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: () {
          HapticFeedback.selectionClick();
          context.push('/card/${entry.card.id}');
        },
        child: ExcludeSemantics(child: WalletCard(entry: entry)),
      ),
    );
  }
}

/// تنبيه فوق المحفظة لما مكافأة تبقى جاهزة
class _RewardBanner extends StatelessWidget {
  const _RewardBanner({required this.entry});
  final WalletEntry entry;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final text = Theme.of(context).textTheme;
    return BrandScope(
      theme: entry.brand.theme,
      child: Builder(builder: (context) {
        final b = context.brand;
        return Material(
          color: b.accent.withValues(alpha: 0.16),
          borderRadius: BorderRadius.circular(LcRadius.lg),
          child: InkWell(
            borderRadius: BorderRadius.circular(LcRadius.lg),
            onTap: () => context.push('/card/${entry.card.id}'),
            child: Padding(
              padding: const EdgeInsets.all(LcSpacing.md),
              child: Row(
                children: [
                  CircleAvatar(backgroundColor: b.accent, child: Icon(Icons.redeem_rounded, color: b.onAccent)),
                  const SizedBox(width: LcSpacing.md),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(l.rewardReadyBanner, style: text.titleSmall?.copyWith(fontWeight: FontWeight.w700)),
                        Text(
                          l.rewardReadyBannerBody(entry.brand.rewardTitle, entry.brand.name),
                          style: text.bodySmall?.copyWith(color: context.palette.muted),
                        ),
                      ],
                    ),
                  ),
                  Icon(Icons.chevron_left_rounded, color: context.palette.muted),
                ],
              ),
            ),
          ),
        );
      }),
    );
  }
}

class _Empty extends StatelessWidget {
  const _Empty();

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    return _Message(icon: Icons.style_rounded, title: l.homeEmptyTitle, body: l.homeEmptyBody);
  }
}

class _Message extends StatelessWidget {
  const _Message({required this.icon, required this.title, this.body});
  final IconData icon;
  final String title;
  final String? body;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final p = context.palette;
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(LcSpacing.xl),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            CircleAvatar(radius: 40, backgroundColor: p.surfaceMuted, child: Icon(icon, size: 36, color: context.brand.primary)),
            const SizedBox(height: LcSpacing.lg),
            Text(title, style: text.titleLarge, textAlign: TextAlign.center),
            if (body != null) ...[
              const SizedBox(height: LcSpacing.sm),
              Text(body!, textAlign: TextAlign.center, style: text.bodyLarge?.copyWith(color: p.muted)),
            ],
          ],
        ),
      ),
    );
  }
}

class _WalletSkeleton extends StatelessWidget {
  const _WalletSkeleton();

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Padding(
      padding: const EdgeInsets.all(LcSpacing.lg),
      child: Column(
        children: [
          for (var i = 0; i < 2; i++)
            Padding(
              padding: const EdgeInsets.only(bottom: LcSpacing.md),
              child: AspectRatio(
                aspectRatio: 1.6,
                child: DecoratedBox(
                  decoration: BoxDecoration(color: p.surfaceMuted, borderRadius: BorderRadius.circular(LcRadius.xl)),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
