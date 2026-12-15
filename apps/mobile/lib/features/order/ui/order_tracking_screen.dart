import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../l10n/gen/app_localizations.dart';
import '../../../theme/app_theme.dart';
import '../../../theme/brand_theme.dart';
import '../../../theme/tokens.g.dart';
import '../../../ui/brand_scope.dart';
import '../../auth/data/auth_repository.dart';
import '../../wallet/data/wallet_repository.dart';
import '../data/order_models.dart';
import '../data/order_repository.dart';
import 'cart_screen.dart' show orderPoints;

/// كود قصير للطلب يقوله العميل للكاشير
String orderCode(String id) => id.substring(0, id.length < 6 ? id.length : 6).toUpperCase();

/// تتبّع الطلب Realtime: Stepper متحرك (اتبعت ← بيتحضّر ← جاهز ← اتسلّم).
class OrderTrackingScreen extends ConsumerWidget {
  const OrderTrackingScreen({super.key, required this.orderId});
  final String orderId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final order = ref.watch(orderProvider(orderId));
    final o = order.value;
    final brand = o == null ? null : ref.watch(brandProvider(o.brandId)).value;

    void close() => context.canPop() ? context.pop() : context.go('/home');

    if (order.hasError || (order.hasValue && o == null)) {
      return Scaffold(appBar: AppBar(leading: CloseButton(onPressed: close)), body: Center(child: Text(l.loadError)));
    }
    if (o == null || brand == null) {
      return Scaffold(appBar: AppBar(leading: CloseButton(onPressed: close)), body: const Center(child: CircularProgressIndicator()));
    }

    return Theme(
      data: AppTheme.build(Theme.of(context).brightness, brand: brand.theme),
      child: Builder(builder: (context) {
        final text = Theme.of(context).textTheme;
        final p = context.palette;
        return Scaffold(
          appBar: AppBar(
            leading: CloseButton(onPressed: close),
            title: Text(l.orderNumber(orderCode(o.id))),
          ),
          body: ListView(
            padding: const EdgeInsets.fromLTRB(LcSpacing.lg, LcSpacing.sm, LcSpacing.lg, LcSpacing.x2xl),
            children: [
              Text('${o.brandName.isEmpty ? brand.name : o.brandName} · ${o.branchName}',
                  style: text.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
              const SizedBox(height: LcSpacing.lg),
              _StatusCard(order: o),
              if (o.status == OrderStatus.completed && o.pointsAwarded) ...[
                const SizedBox(height: LcSpacing.lg),
                _PointsBanner(order: o, brandName: brand.name),
              ],
              const SizedBox(height: LcSpacing.xl),
              Text(l.orderItemsTitle, style: text.titleSmall),
              const SizedBox(height: LcSpacing.sm),
              Container(
                padding: const EdgeInsets.all(LcSpacing.lg),
                decoration: BoxDecoration(
                  color: p.surface,
                  borderRadius: BorderRadius.circular(LcRadius.lg),
                  border: Border.all(color: p.border),
                ),
                child: Column(
                  children: [
                    for (final line in o.items)
                      Padding(
                        padding: const EdgeInsets.only(bottom: LcSpacing.sm),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            SizedBox(width: 32, child: Text('${line.qty}×', style: text.titleSmall?.copyWith(color: context.brand.primary))),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(line.name, style: text.bodyLarge),
                                  if (line.note != null) Text(line.note!, style: text.bodySmall?.copyWith(color: p.muted)),
                                ],
                              ),
                            ),
                            Text(formatEgp(line.price * line.qty), style: text.bodyMedium),
                          ],
                        ),
                      ),
                    if (o.notes != null) ...[
                      Divider(color: p.border),
                      Row(
                        children: [
                          Icon(Icons.chat_bubble_outline_rounded, size: 16, color: p.muted),
                          const SizedBox(width: LcSpacing.sm),
                          Expanded(child: Text(o.notes!, style: text.bodySmall?.copyWith(color: p.muted))),
                        ],
                      ),
                    ],
                    Divider(height: LcSpacing.xl, color: p.border),
                    Row(
                      children: [
                        Expanded(child: Text(l.cartTotal, style: text.titleSmall)),
                        Text(formatEgp(o.total), style: text.titleMedium?.copyWith(fontWeight: FontWeight.w800)),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Align(
                      alignment: AlignmentDirectional.centerStart,
                      child: Text(l.payOnPickup, style: text.bodySmall?.copyWith(color: p.muted)),
                    ),
                  ],
                ),
              ),
              if (o.status == OrderStatus.pending) ...[
                const SizedBox(height: LcSpacing.xl),
                _CancelButton(orderId: o.id),
              ],
            ],
          ),
        );
      }),
    );
  }
}

class _StatusCard extends StatelessWidget {
  const _StatusCard({required this.order});
  final CustomerOrder order;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final p = context.palette;
    final b = context.brand;
    final text = Theme.of(context).textTheme;

    if (order.status == OrderStatus.cancelled) {
      return Container(
        padding: const EdgeInsets.all(LcSpacing.lg),
        decoration: BoxDecoration(color: p.danger.withValues(alpha: 0.1), borderRadius: BorderRadius.circular(LcRadius.lg)),
        child: Row(
          children: [
            Icon(Icons.cancel_rounded, color: p.danger, size: 36),
            const SizedBox(width: LcSpacing.md),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(l.statusCancelled, style: text.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                  Text(l.statusCancelledHint, style: text.bodyMedium?.copyWith(color: p.muted)),
                ],
              ),
            ),
          ],
        ),
      );
    }

    const steps = [OrderStatus.pending, OrderStatus.accepted, OrderStatus.ready, OrderStatus.completed];
    final current = steps.indexOf(order.status);
    final titles = [l.statusPending, l.statusAccepted, l.statusReady, l.statusCompleted];
    final hints = [l.statusPendingHint, l.statusAcceptedHint, l.statusReadyHint(order.branchName), l.statusCompletedHint];
    final icons = [Icons.send_rounded, Icons.coffee_maker_rounded, Icons.notifications_active_rounded, Icons.check_rounded];

    return Container(
      padding: const EdgeInsets.all(LcSpacing.lg),
      decoration: BoxDecoration(
        color: p.surface,
        borderRadius: BorderRadius.circular(LcRadius.lg),
        border: Border.all(color: p.border),
      ),
      child: Column(
        children: [
          for (var i = 0; i < steps.length; i++)
            _Step(
              icon: icons[i],
              title: titles[i],
              hint: i == current ? hints[i] : null,
              time: order.history[steps[i]],
              state: i < current ? _StepState.done : (i == current ? _StepState.active : _StepState.todo),
              isLast: i == steps.length - 1,
              color: b.primary,
              onColor: b.onPrimary,
            ),
        ],
      ),
    );
  }
}

enum _StepState { done, active, todo }

class _Step extends StatefulWidget {
  const _Step({
    required this.icon,
    required this.title,
    required this.state,
    required this.isLast,
    required this.color,
    required this.onColor,
    this.hint,
    this.time,
  });
  final IconData icon;
  final String title;
  final String? hint;
  final DateTime? time;
  final _StepState state;
  final bool isLast;
  final Color color;
  final Color onColor;

  @override
  State<_Step> createState() => _StepWidgetState();
}

class _StepWidgetState extends State<_Step> with SingleTickerProviderStateMixin {
  late final _pulse = AnimationController(vsync: this, duration: const Duration(milliseconds: 1400));

  @override
  void initState() {
    super.initState();
    _syncPulse();
  }

  @override
  void didUpdateWidget(_Step old) {
    super.didUpdateWidget(old);
    if (old.state != widget.state) {
      _syncPulse();
      if (widget.state == _StepState.active) HapticFeedback.mediumImpact();
    }
  }

  void _syncPulse() {
    final reduce = WidgetsBinding.instance.platformDispatcher.accessibilityFeatures.disableAnimations;
    if (widget.state == _StepState.active && !widget.isLast && !reduce) {
      _pulse.repeat();
    } else {
      _pulse
        ..stop()
        ..value = 0;
    }
  }

  @override
  void dispose() {
    _pulse.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final text = Theme.of(context).textTheme;
    final reached = widget.state != _StepState.todo;
    const dot = 40.0;

    final dotWidget = SizedBox.square(
      dimension: dot,
      child: Stack(
        alignment: Alignment.center,
        clipBehavior: Clip.none,
        children: [
          AnimatedBuilder(
            animation: _pulse,
            builder: (_, _) => _pulse.value == 0
                ? const SizedBox.shrink()
                : Container(
                    width: dot + 16 * _pulse.value,
                    height: dot + 16 * _pulse.value,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: widget.color.withValues(alpha: 0.35 * (1 - _pulse.value)),
                    ),
                  ),
          ),
          AnimatedContainer(
            duration: const Duration(milliseconds: 400),
            curve: Curves.easeOutBack,
            width: dot,
            height: dot,
            decoration: BoxDecoration(shape: BoxShape.circle, color: reached ? widget.color : p.surfaceMuted),
            child: AnimatedSwitcher(
              duration: const Duration(milliseconds: 300),
              transitionBuilder: (c, a) => ScaleTransition(scale: a, child: c),
              child: Icon(
                widget.state == _StepState.done ? Icons.check_rounded : widget.icon,
                key: ValueKey(widget.state),
                size: 20,
                color: reached ? widget.onColor : p.muted,
              ),
            ),
          ),
        ],
      ),
    );

    final content = Padding(
      padding: EdgeInsets.only(top: 8, bottom: widget.isLast ? 0 : LcSpacing.lg),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  widget.title,
                  style: text.titleSmall?.copyWith(
                    fontWeight: widget.state == _StepState.active ? FontWeight.w800 : FontWeight.w600,
                    color: reached ? p.text : p.muted,
                  ),
                ),
              ),
              if (widget.time != null) Text(formatTime(context, widget.time!), style: text.bodySmall?.copyWith(color: p.muted)),
            ],
          ),
          AnimatedSize(
            duration: const Duration(milliseconds: 250),
            alignment: AlignmentDirectional.topStart,
            child: widget.hint == null
                ? const SizedBox(width: double.infinity)
                : Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Text(widget.hint!, style: text.bodyMedium?.copyWith(color: p.muted)),
                  ),
          ),
        ],
      ),
    );

    // الخط بين الخطوات: Positioned جوه Stack بياخد طول المحتوى من غير IntrinsicHeight
    return Stack(
      children: [
        if (!widget.isLast)
          PositionedDirectional(
            start: dot / 2 - 1.5,
            top: dot + 4,
            bottom: 4,
            width: 3,
            child: ClipRRect(
              borderRadius: BorderRadius.circular(2),
              child: Stack(
                fit: StackFit.expand,
                children: [
                  ColoredBox(color: p.border),
                  AnimatedFractionallySizedBox(
                    duration: const Duration(milliseconds: 500),
                    curve: Curves.easeInOut,
                    heightFactor: widget.state == _StepState.done ? 1 : 0,
                    alignment: Alignment.topCenter,
                    child: ColoredBox(color: widget.color),
                  ),
                ],
              ),
            ),
          ),
        ConstrainedBox(
          // مسافة ثابتة بين الخطوات حتى لو مفيش وصف تحت العنوان
          constraints: BoxConstraints(minHeight: widget.isLast ? dot : dot + 32),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              dotWidget,
              const SizedBox(width: LcSpacing.md),
              Expanded(child: content),
            ],
          ),
        ),
      ],
    );
  }
}

class _PointsBanner extends ConsumerWidget {
  const _PointsBanner({required this.order, required this.brandName});
  final CustomerOrder order;
  final String brandName;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final b = context.brand;
    final text = Theme.of(context).textTheme;
    final uid = ref.watch(authStateProvider).value?.uid;
    return Container(
      padding: const EdgeInsets.all(LcSpacing.lg),
      decoration: BoxDecoration(color: b.accent, borderRadius: BorderRadius.circular(LcRadius.lg)),
      child: Row(
        children: [
          Icon(Icons.celebration_rounded, color: b.onAccent, size: 32),
          const SizedBox(width: LcSpacing.md),
          Expanded(
            child: Text(l.pointsAdded(orderPoints, brandName), style: text.titleSmall?.copyWith(color: b.onAccent, fontWeight: FontWeight.w700)),
          ),
          if (uid != null)
            TextButton(
              onPressed: () => context.push('/card/${order.brandId}_$uid'),
              style: TextButton.styleFrom(foregroundColor: b.onAccent),
              child: Text(l.viewCard),
            ),
        ],
      ),
    );
  }
}

class _CancelButton extends ConsumerStatefulWidget {
  const _CancelButton({required this.orderId});
  final String orderId;

  @override
  ConsumerState<_CancelButton> createState() => _CancelButtonState();
}

class _CancelButtonState extends ConsumerState<_CancelButton> {
  bool _busy = false;

  Future<void> _cancel() async {
    final l = AppLocalizations.of(context);
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: Text(l.cancelConfirm),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: Text(l.keepOrder)),
          TextButton(
            onPressed: () => Navigator.pop(c, true),
            style: TextButton.styleFrom(foregroundColor: context.palette.danger),
            child: Text(l.cancelOrder),
          ),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    setState(() => _busy = true);
    try {
      await ref.read(orderRepositoryProvider).cancel(widget.orderId);
    } catch (_) {
      // الفرع قبله في نفس اللحظة: القواعد بترفض، والشاشة هتتحدّث لوحدها
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(l.errUnknown)));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => OutlinedButton.icon(
        onPressed: _busy ? null : _cancel,
        style: OutlinedButton.styleFrom(
          foregroundColor: context.palette.danger,
          side: BorderSide(color: context.palette.danger.withValues(alpha: 0.5)),
          minimumSize: const Size.fromHeight(48),
        ),
        icon: const Icon(Icons.close_rounded),
        label: Text(AppLocalizations.of(context).cancelOrder),
      );
}
