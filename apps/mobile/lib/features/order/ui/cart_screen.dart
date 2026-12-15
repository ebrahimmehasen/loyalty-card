import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/push_service.dart';
import '../../../l10n/gen/app_localizations.dart';
import '../../../theme/app_theme.dart';
import '../../../theme/brand_theme.dart';
import '../../../theme/tokens.g.dart';
import '../data/cart.dart';
import '../data/order_models.dart';
import '../data/order_repository.dart';
import 'branch_themed.dart';
import 'menu_screen.dart' show QtyStepper;

/// نقط الطلب من التطبيق (نفس ORDER_POINTS في الـ Function)
const orderPoints = 2;

class CartScreen extends StatelessWidget {
  const CartScreen({super.key, required this.branchId});
  final String branchId;

  @override
  Widget build(BuildContext context) => BranchThemed(
        branchId: branchId,
        builder: (context, branch, brand) => _Cart(branch: branch, brandName: brand.name),
      );
}

class _Cart extends ConsumerStatefulWidget {
  const _Cart({required this.branch, required this.brandName});
  final BranchSummary branch;
  final String brandName;

  @override
  ConsumerState<_Cart> createState() => _CartState();
}

class _CartState extends ConsumerState<_Cart> {
  late final _notes = TextEditingController(text: ref.read(cartProvider).notes);
  final _openNotes = <String>{};
  bool _sending = false;

  @override
  void dispose() {
    _notes.dispose();
    super.dispose();
  }

  Future<void> _confirm() async {
    final l = AppLocalizations.of(context);
    final cart = ref.read(cartProvider);
    final notifier = ref.read(cartProvider.notifier);
    final messenger = ScaffoldMessenger.of(context);
    setState(() => _sending = true);
    try {
      final id = await ref.read(orderRepositoryProvider).createOrder(
            branchId: widget.branch.id,
            lines: cart.toInput(),
            notes: _notes.text,
          );
      notifier.clear();
      notifier.setNotes('');
      // اللحظة المناسبة نطلب فيها إذن الإشعارات: عشان يعرف الطلب جهز
      unawaited(ref.read(pushServiceProvider).requestAndRegister());
      if (mounted) context.go('/orders/$id');
    } on OrderFailure catch (e) {
      if (!mounted) return;
      switch (e.code) {
        case OrderFailureCode.itemUnavailable:
          notifier.drop(e.itemIds);
          messenger.showSnackBar(SnackBar(content: Text(l.errItemUnavailable(e.itemNames.join('، ')))));
        case OrderFailureCode.branchClosed || OrderFailureCode.branchInactive:
          await showDialog<void>(
            context: context,
            builder: (c) => AlertDialog(
              title: Text(l.errBranchClosedTitle),
              content: Text(l.errBranchClosedBody),
              actions: [TextButton(onPressed: () => Navigator.pop(c), child: Text(l.ok))],
            ),
          );
        case OrderFailureCode.tooManyOpen:
          messenger.showSnackBar(SnackBar(content: Text(l.errTooManyOpen)));
        case OrderFailureCode.network:
          messenger.showSnackBar(SnackBar(content: Text(l.errNetwork)));
        case OrderFailureCode.unknown:
          messenger.showSnackBar(SnackBar(content: Text(l.errUnknown)));
      }
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final text = Theme.of(context).textTheme;
    final p = context.palette;
    final b = context.brand;
    final cart = ref.watch(cartProvider);
    final notifier = ref.read(cartProvider.notifier);

    return Scaffold(
      appBar: AppBar(title: Text(l.cartTitle)),
      body: cart.isEmpty
          ? Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(Icons.shopping_bag_outlined, size: 56, color: p.muted),
                  const SizedBox(height: LcSpacing.md),
                  Text(l.cartEmpty, style: text.titleMedium?.copyWith(color: p.muted)),
                ],
              ),
            )
          : ListView(
              padding: const EdgeInsets.all(LcSpacing.lg),
              children: [
                Text('${widget.brandName} · ${widget.branch.name}', style: text.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                const SizedBox(height: LcSpacing.md),
                _Box(
                  child: Column(
                    children: [
                      for (final (i, line) in cart.lines.values.indexed) ...[
                        if (i > 0) Divider(height: LcSpacing.xl, color: p.border),
                        Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(line.item.name, style: text.titleSmall?.copyWith(fontWeight: FontWeight.w700)),
                                  Text(formatEgp(line.subtotal), style: text.bodyMedium?.copyWith(color: p.muted)),
                                ],
                              ),
                            ),
                            IconButton(
                              tooltip: l.cartItemNote,
                              onPressed: () => setState(() => _openNotes.contains(line.item.id)
                                  ? _openNotes.remove(line.item.id)
                                  : _openNotes.add(line.item.id)),
                              icon: Icon(line.note.isEmpty ? Icons.edit_note_rounded : Icons.sticky_note_2_rounded,
                                  color: line.note.isEmpty ? p.muted : b.primary),
                            ),
                            QtyStepper(qty: line.qty, onAdd: () => notifier.add(line.item), onRemove: () => notifier.remove(line.item.id)),
                          ],
                        ),
                        AnimatedSize(
                          duration: const Duration(milliseconds: 200),
                          child: _openNotes.contains(line.item.id) || line.note.isNotEmpty
                              ? Padding(
                                  padding: const EdgeInsets.only(top: LcSpacing.sm),
                                  child: TextFormField(
                                    initialValue: line.note,
                                    maxLength: 140,
                                    decoration: InputDecoration(hintText: l.cartItemNote, counterText: '', isDense: true),
                                    onChanged: (v) => notifier.setNote(line.item.id, v),
                                  ),
                                )
                              : const SizedBox(width: double.infinity),
                        ),
                      ],
                    ],
                  ),
                ),
                const SizedBox(height: LcSpacing.lg),
                Text(l.cartNotes, style: text.titleSmall),
                const SizedBox(height: LcSpacing.sm),
                TextField(
                  controller: _notes,
                  maxLength: 300,
                  minLines: 2,
                  maxLines: 4,
                  decoration: InputDecoration(hintText: l.cartNotesHint),
                  onChanged: notifier.setNotes,
                ),
                const SizedBox(height: LcSpacing.sm),
                _Box(
                  child: Column(
                    children: [
                      Row(
                        children: [
                          Expanded(child: Text(l.cartTotal, style: text.titleMedium)),
                          Text(formatEgp(cart.total), style: text.titleLarge?.copyWith(fontWeight: FontWeight.w800)),
                        ],
                      ),
                      const SizedBox(height: LcSpacing.sm),
                      Row(
                        children: [
                          Icon(Icons.payments_outlined, size: 20, color: p.muted),
                          const SizedBox(width: LcSpacing.sm),
                          Expanded(child: Text(l.payOnPickup, style: text.bodyMedium?.copyWith(color: p.muted))),
                        ],
                      ),
                      const SizedBox(height: LcSpacing.sm),
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(LcSpacing.md),
                        decoration: BoxDecoration(color: b.accent.withValues(alpha: 0.18), borderRadius: BorderRadius.circular(LcRadius.md)),
                        child: Row(
                          children: [
                            Icon(Icons.bolt_rounded, color: b.primary),
                            const SizedBox(width: LcSpacing.sm),
                            Expanded(child: Text(l.pointsOnOrder(orderPoints), style: text.bodyMedium?.copyWith(fontWeight: FontWeight.w600))),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 96),
              ],
            ),
      bottomNavigationBar: cart.isEmpty
          ? null
          : SafeArea(
              minimum: const EdgeInsets.fromLTRB(LcSpacing.lg, LcSpacing.sm, LcSpacing.lg, LcSpacing.md),
              child: FilledButton(
                onPressed: _sending ? null : _confirm,
                style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(56)),
                child: _sending
                    ? SizedBox.square(dimension: 22, child: CircularProgressIndicator(strokeWidth: 2.5, color: b.onPrimary))
                    : Text('${l.confirmOrder} · ${formatEgp(cart.total)}'),
              ),
            ),
    );
  }
}

class _Box extends StatelessWidget {
  const _Box({required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Container(
      padding: const EdgeInsets.all(LcSpacing.lg),
      decoration: BoxDecoration(
        color: p.surface,
        borderRadius: BorderRadius.circular(LcRadius.lg),
        border: Border.all(color: p.border),
      ),
      child: child,
    );
  }
}
