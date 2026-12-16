import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/pending_branch_token.dart';
import '../../core/push_service.dart';
import '../../l10n/gen/app_localizations.dart';
import '../../theme/app_theme.dart';
import '../../theme/tokens.g.dart';
import '../account/ui/delete_account.dart';
import '../auth/data/auth_repository.dart';
import '../auth/data/profile_repository.dart';
import '../nearby/data/nearby_service.dart';
import '../order/data/order_models.dart';
import '../wallet/data/wallet_repository.dart';
import '../order/data/order_repository.dart';
import '../order/ui/order_tracking_screen.dart' show orderCode;
import '../wallet/ui/wallet_view.dart';

/// الرئيسية: المحفظة + زرار الـ Scan.
class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({super.key});

  @override
  ConsumerState<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends ConsumerState<HomeScreen> {
  @override
  void initState() {
    super.initState();
    // لو العميل عمل Scan قبل الـ Login، كمّل تعليم الكارت على طول
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _resumePendingStamp();
      final push = ref.read(pushServiceProvider);
      push.registerIfAllowed();
      push.listen(GoRouter.of(context));
      ref.read(nearbyServiceProvider).syncIfEnabled();
    });
  }

  /// أول كارت للعميل = اللحظة اللي إشعار القرب يبقى له معنى: نعرض الشرح مرة واحدة
  Future<void> _maybeOfferNearby(int cardCount) async {
    final nearby = ref.read(nearbyServiceProvider);
    if (cardCount == 0 || !NearbyService.isSupported || await nearby.wasPrompted()) return;
    if (mounted) context.push('/nearby');
  }

  Future<void> _resumePendingStamp() async {
    final token = await ref.read(pendingBranchTokenStoreProvider).take();
    if (token != null && mounted) context.push('/stamp/${Uri.encodeComponent(token)}');
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final p = context.palette;
    final profile = ref.watch(currentProfileProvider).value;
    // كارت جديد (براند جديد) = فروع جديدة تتسجّل
    ref.listen(myCardsProvider.select((c) => c.value?.map((x) => x.brandId).toSet().length ?? 0), (prev, next) {
      if (prev == next) return;
      ref.read(nearbyServiceProvider).syncIfEnabled();
      _maybeOfferNearby(next);
    });

    return Scaffold(
      floatingActionButtonLocation: FloatingActionButtonLocation.centerFloat,
      floatingActionButton: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          FloatingActionButton.extended(
            heroTag: 'fab-scan',
            onPressed: () => context.push('/scan'),
            icon: const Icon(Icons.qr_code_scanner_rounded),
            label: Text(l.scan),
          ),
          const SizedBox(width: LcSpacing.md),
          FloatingActionButton.extended(
            heroTag: 'fab-order',
            backgroundColor: p.surface,
            foregroundColor: p.text,
            onPressed: () => context.push('/order'),
            icon: const Icon(Icons.bolt_rounded),
            label: Text(l.orderCta),
          ),
        ],
      ),
      appBar: AppBar(
        centerTitle: false,
        title: Row(
          children: [
            CircleAvatar(
              radius: 20,
              backgroundColor: p.surfaceMuted,
              backgroundImage: profile?.photoUrl == null ? null : NetworkImage(profile!.photoUrl!),
              child: profile?.photoUrl == null ? Icon(Icons.person_rounded, color: p.muted) : null,
            ),
            const SizedBox(width: LcSpacing.md),
            Expanded(child: Text(l.homeGreeting(profile?.firstName ?? ''), overflow: TextOverflow.ellipsis)),
          ],
        ),
        actions: [
          PopupMenuButton<String>(
            icon: const Icon(Icons.more_vert_rounded),
            onSelected: (v) {
              if (v == 'design') context.push('/debug/design');
              if (v == 'nearby') context.push('/nearby');
              if (v == 'privacy') openPrivacyPolicy();
              if (v == 'delete') confirmDeleteAccount(context, ref);
              if (v == 'signout') {
                Future.wait([
                  ref.read(pushServiceProvider).unregister(),
                  ref.read(nearbyServiceProvider).disable(),
                ]).whenComplete(() => ref.read(authRepositoryProvider).signOut());
              }
            },
            itemBuilder: (_) => [
              PopupMenuItem(value: 'nearby', child: Text(l.nearbyMenu)),
              if (kDebugMode) PopupMenuItem(value: 'design', child: Text(l.designSystem)),
              PopupMenuItem(value: 'privacy', child: Text(l.privacyPolicy)),
              PopupMenuItem(value: 'signout', child: Text(l.signOut)),
              const PopupMenuDivider(),
              PopupMenuItem(
                value: 'delete',
                child: Text(l.deleteAccount, style: TextStyle(color: context.palette.danger)),
              ),
            ],
          ),
        ],
      ),
      body: const Column(
        children: [
          _ActiveOrders(),
          Expanded(child: WalletView()),
        ],
      ),
    );
  }
}

/// الطلبات المفتوحة فوق المحفظة: بتتحدّث Realtime والضغط بيفتح التتبّع
class _ActiveOrders extends ConsumerWidget {
  const _ActiveOrders();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final p = context.palette;
    final text = Theme.of(context).textTheme;
    final orders = ref.watch(openOrdersProvider).value ?? const [];
    return AnimatedSize(
      duration: const Duration(milliseconds: 250),
      child: Column(
        children: [
          for (final o in orders)
            Padding(
              padding: const EdgeInsets.fromLTRB(LcSpacing.lg, LcSpacing.sm, LcSpacing.lg, 0),
              child: Material(
                color: o.status == OrderStatus.ready ? p.success.withValues(alpha: 0.14) : p.surfaceMuted,
                borderRadius: BorderRadius.circular(LcRadius.lg),
                child: InkWell(
                  borderRadius: BorderRadius.circular(LcRadius.lg),
                  onTap: () => context.push('/orders/${o.id}'),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: LcSpacing.lg, vertical: LcSpacing.md),
                    child: Row(
                      children: [
                        Icon(
                          o.status == OrderStatus.ready ? Icons.notifications_active_rounded : Icons.receipt_long_rounded,
                          color: o.status == OrderStatus.ready ? p.success : p.muted,
                        ),
                        const SizedBox(width: LcSpacing.md),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(l.activeOrder(o.branchName), style: text.titleSmall?.copyWith(fontWeight: FontWeight.w700)),
                              Text(
                                '${_statusText(l, o.status)} · #${orderCode(o.id)}',
                                style: text.bodySmall?.copyWith(color: p.muted),
                              ),
                            ],
                          ),
                        ),
                        Icon(Icons.chevron_left_rounded, color: p.muted),
                      ],
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  static String _statusText(AppLocalizations l, OrderStatus s) => switch (s) {
        OrderStatus.pending => l.statusPending,
        OrderStatus.accepted => l.statusAccepted,
        OrderStatus.ready => l.statusReady,
        OrderStatus.completed => l.statusCompleted,
        OrderStatus.cancelled => l.statusCancelled,
      };
}
