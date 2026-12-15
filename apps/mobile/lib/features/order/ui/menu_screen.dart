import 'package:flutter/rendering.dart' show ScrollCacheExtent;
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../l10n/gen/app_localizations.dart';
import '../../../theme/app_theme.dart';
import '../../../theme/brand_theme.dart';
import '../../../theme/tokens.g.dart';
import '../../wallet/data/wallet_models.dart';
import '../data/cart.dart';
import '../data/order_models.dart';
import '../data/order_repository.dart';
import 'branch_themed.dart';

/// المنيو بثيم البراند: هيدر فيه Badge "×2 نقط"، تابات أقسام Sticky، وشريط السلة تحت.
class MenuScreen extends StatelessWidget {
  const MenuScreen({super.key, required this.branchId});
  final String branchId;

  @override
  Widget build(BuildContext context) => BranchThemed(
        branchId: branchId,
        builder: (context, branch, brand) => _Menu(branch: branch, brand: brand),
      );
}

class _Menu extends ConsumerStatefulWidget {
  const _Menu({required this.branch, required this.brand});
  final BranchSummary branch;
  final BrandInfo brand;

  @override
  ConsumerState<_Menu> createState() => _MenuState();
}

class _MenuState extends ConsumerState<_Menu> {
  final _scroll = ScrollController();
  final _tabsScroll = ScrollController();
  final _sectionKeys = <String, GlobalKey>{};
  final _tabKeys = <String, GlobalKey>{};
  String? _selected;
  bool _jumping = false;

  static const _tabsHeight = 56.0;

  @override
  void initState() {
    super.initState();
    // السلة لفرع واحد: لو فرع تاني بتبدأ من جديد
    WidgetsBinding.instance.addPostFrameCallback((_) => ref.read(cartProvider.notifier).openBranch(widget.branch.id));
    _scroll.addListener(_syncTab);
  }

  @override
  void dispose() {
    _scroll.dispose();
    _tabsScroll.dispose();
    super.dispose();
  }

  GlobalKey _keyFor(Map<String, GlobalKey> m, String id) => m.putIfAbsent(id, GlobalKey.new);

  /// التاب المختار = آخر قسم عنوانه عدّى تحت التابات
  void _syncTab() {
    if (_jumping) return;
    final top = MediaQuery.paddingOf(context).top + kToolbarHeight + _tabsHeight + 8;
    String? current;
    for (final e in _sectionKeys.entries) {
      final box = e.value.currentContext?.findRenderObject() as RenderBox?;
      if (box == null || !box.attached) continue;
      if (box.localToGlobal(Offset.zero).dy <= top) current = e.key;
    }
    current ??= _sectionKeys.keys.firstOrNull;
    if (current != null && current != _selected) {
      setState(() => _selected = current);
      _revealTab(current);
    }
  }

  void _revealTab(String id) {
    final ctx = _tabKeys[id]?.currentContext;
    if (ctx != null) Scrollable.ensureVisible(ctx, alignment: 0.5, duration: const Duration(milliseconds: 250));
  }

  Future<void> _jumpTo(String id) async {
    final ctx = _sectionKeys[id]?.currentContext;
    if (ctx == null) return;
    setState(() => _selected = id);
    _revealTab(id);
    _jumping = true;
    await Scrollable.ensureVisible(
      ctx,
      duration: const Duration(milliseconds: 350),
      curve: Curves.easeOutCubic,
      alignmentPolicy: ScrollPositionAlignmentPolicy.explicit,
    );
    _jumping = false;
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final menu = ref.watch(menuProvider(widget.branch.id));
    final cart = ref.watch(cartProvider);
    final p = context.palette;

    return Scaffold(
      body: menu.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (_, _) => Center(child: Text(l.loadError)),
        data: (sections) {
          _selected ??= sections.firstOrNull?.category.id;
          return CustomScrollView(
            controller: _scroll,
            // المنيو صغير: نبني كل الأقسام عشان التنقّل بالتابات يلاقيها
            scrollCacheExtent: const ScrollCacheExtent.pixels(4000),
            slivers: [
              _Header(branch: widget.branch, brand: widget.brand),
              if (sections.isEmpty)
                SliverFillRemaining(
                  hasScrollBody: false,
                  child: Center(child: Text(l.menuEmpty, style: TextStyle(color: p.muted))),
                )
              else ...[
                SliverPersistentHeader(
                  pinned: true,
                  delegate: _TabsDelegate(
                    height: _tabsHeight,
                    child: _Tabs(
                      sections: sections,
                      selected: _selected,
                      controller: _tabsScroll,
                      keyFor: (id) => _keyFor(_tabKeys, id),
                      onTap: _jumpTo,
                    ),
                  ),
                ),
                for (final s in sections) ...[
                  SliverToBoxAdapter(
                    child: Padding(
                      key: _keyFor(_sectionKeys, s.category.id),
                      padding: const EdgeInsets.fromLTRB(LcSpacing.lg, LcSpacing.xl, LcSpacing.lg, LcSpacing.sm),
                      child: Text(s.category.name, style: Theme.of(context).textTheme.titleLarge),
                    ),
                  ),
                  SliverPadding(
                    padding: const EdgeInsets.symmetric(horizontal: LcSpacing.lg),
                    sliver: SliverList.separated(
                      itemCount: s.items.length,
                      separatorBuilder: (_, _) => const SizedBox(height: LcSpacing.sm),
                      itemBuilder: (_, i) => _ItemCard(item: s.items[i]),
                    ),
                  ),
                ],
                // مساحة لشريط السلة
                SliverToBoxAdapter(child: SizedBox(height: cart.isEmpty ? LcSpacing.x3xl : 120)),
              ],
            ],
          );
        },
      ),
      bottomNavigationBar: _CartBar(cart: cart, branchId: widget.branch.id),
    );
  }
}

class _Header extends StatelessWidget {
  const _Header({required this.branch, required this.brand});
  final BranchSummary branch;
  final BrandInfo brand;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final b = context.brand;
    final text = Theme.of(context).textTheme;
    return SliverAppBar(
      pinned: true,
      expandedHeight: 196,
      backgroundColor: b.primary,
      foregroundColor: b.onPrimary,
      title: Text(brand.name),
      flexibleSpace: FlexibleSpaceBar(
        collapseMode: CollapseMode.pin,
        background: Container(
          color: b.primary,
          padding: EdgeInsets.fromLTRB(LcSpacing.lg, MediaQuery.paddingOf(context).top + kToolbarHeight, LcSpacing.lg, LcSpacing.lg),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Container(
                width: 64,
                height: 64,
                clipBehavior: Clip.antiAlias,
                decoration: BoxDecoration(color: b.accent, shape: BoxShape.circle, border: Border.all(color: b.onPrimary.withValues(alpha: 0.3), width: 3)),
                child: b.logoUrl == null
                    ? Icon(b.stampIcon.icon, color: b.onAccent, size: 32)
                    : Image.network(b.logoUrl!, fit: BoxFit.cover, errorBuilder: (_, _, _) => Icon(b.stampIcon.icon, color: b.onAccent, size: 32)),
              ),
              const SizedBox(width: LcSpacing.md),
              Expanded(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('فرع ${branch.name}', style: text.titleMedium?.copyWith(color: b.onPrimary, fontWeight: FontWeight.w700)),
                    const SizedBox(height: 6),
                    Tooltip(
                      message: l.menuDoublePointsHint,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(color: b.accent, borderRadius: BorderRadius.circular(LcRadius.full)),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(Icons.bolt_rounded, size: 16, color: b.onAccent),
                            const SizedBox(width: 2),
                            Text(l.menuDoublePoints, style: text.labelLarge?.copyWith(color: b.onAccent, fontWeight: FontWeight.w700)),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(l.menuDoublePointsHint, style: text.bodySmall?.copyWith(color: b.onPrimary.withValues(alpha: 0.85))),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _TabsDelegate extends SliverPersistentHeaderDelegate {
  _TabsDelegate({required this.height, required this.child});
  final double height;
  final Widget child;

  @override
  double get minExtent => height;
  @override
  double get maxExtent => height;

  @override
  Widget build(BuildContext context, double shrinkOffset, bool overlapsContent) => Material(
        color: Theme.of(context).scaffoldBackgroundColor,
        elevation: overlapsContent || shrinkOffset > 0 ? 2 : 0,
        child: child,
      );

  @override
  bool shouldRebuild(_TabsDelegate old) => old.child != child;
}

class _Tabs extends StatelessWidget {
  const _Tabs({required this.sections, required this.selected, required this.controller, required this.keyFor, required this.onTap});
  final List<MenuSection> sections;
  final String? selected;
  final ScrollController controller;
  final GlobalKey Function(String) keyFor;
  final ValueChanged<String> onTap;

  @override
  Widget build(BuildContext context) {
    final b = context.brand;
    final p = context.palette;
    return ListView.separated(
      controller: controller,
      scrollDirection: Axis.horizontal,
      padding: const EdgeInsets.symmetric(horizontal: LcSpacing.lg, vertical: 10),
      itemCount: sections.length,
      separatorBuilder: (_, _) => const SizedBox(width: LcSpacing.sm),
      itemBuilder: (context, i) {
        final c = sections[i].category;
        final on = c.id == selected;
        return AnimatedContainer(
          key: keyFor(c.id),
          duration: const Duration(milliseconds: 200),
          decoration: BoxDecoration(
            color: on ? b.primary : p.surfaceMuted,
            borderRadius: BorderRadius.circular(LcRadius.full),
          ),
          child: InkWell(
            borderRadius: BorderRadius.circular(LcRadius.full),
            onTap: () => onTap(c.id),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: LcSpacing.lg),
              child: Center(
                child: Text(
                  c.name,
                  style: Theme.of(context).textTheme.labelLarge?.copyWith(
                        color: on ? b.onPrimary : p.text,
                        fontWeight: on ? FontWeight.w700 : FontWeight.w500,
                      ),
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}

class _ItemCard extends ConsumerWidget {
  const _ItemCard({required this.item});
  final MenuItem item;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final text = Theme.of(context).textTheme;
    final p = context.palette;
    final b = context.brand;
    final qty = ref.watch(cartProvider.select((c) => c.qtyOf(item.id)));
    final cart = ref.read(cartProvider.notifier);

    return Opacity(
      opacity: item.isAvailable ? 1 : 0.5,
      child: Container(
        padding: const EdgeInsets.all(LcSpacing.sm),
        decoration: BoxDecoration(
          color: p.surface,
          borderRadius: BorderRadius.circular(LcRadius.lg),
          border: Border.all(color: qty > 0 ? b.primary.withValues(alpha: 0.6) : p.border, width: qty > 0 ? 1.5 : 1),
        ),
        child: Row(
          children: [
            _ItemImage(item: item),
            const SizedBox(width: LcSpacing.md),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(item.name, style: text.titleSmall?.copyWith(fontWeight: FontWeight.w700)),
                  if (item.description.isNotEmpty) ...[
                    const SizedBox(height: 2),
                    Text(item.description, maxLines: 2, overflow: TextOverflow.ellipsis, style: text.bodySmall?.copyWith(color: p.muted)),
                  ],
                  const SizedBox(height: LcSpacing.sm),
                  Row(
                    children: [
                      Expanded(child: Text(formatEgp(item.price), style: text.titleSmall?.copyWith(color: b.primary, fontWeight: FontWeight.w700))),
                      if (!item.isAvailable)
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                          decoration: BoxDecoration(color: p.surfaceMuted, borderRadius: BorderRadius.circular(LcRadius.full)),
                          child: Text(l.itemUnavailable, style: text.labelSmall),
                        )
                      else if (qty == 0)
                        FilledButton.tonalIcon(
                          onPressed: () {
                            HapticFeedback.selectionClick();
                            cart.add(item);
                          },
                          style: FilledButton.styleFrom(minimumSize: const Size(0, 36), padding: const EdgeInsets.symmetric(horizontal: 14)),
                          icon: const Icon(Icons.add_rounded, size: 18),
                          label: Text(l.addToCart),
                        )
                      else
                        QtyStepper(qty: qty, onAdd: () => cart.add(item), onRemove: () => cart.remove(item.id)),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ItemImage extends StatelessWidget {
  const _ItemImage({required this.item});
  final MenuItem item;

  @override
  Widget build(BuildContext context) {
    final b = context.brand;
    final placeholder = Container(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topRight,
          end: Alignment.bottomLeft,
          colors: [b.accent.withValues(alpha: 0.35), b.primary.withValues(alpha: 0.25)],
        ),
      ),
      child: Icon(b.stampIcon.icon, color: b.primary.withValues(alpha: 0.7), size: 32),
    );
    return ClipRRect(
      borderRadius: BorderRadius.circular(LcRadius.md),
      child: SizedBox.square(
        dimension: 88,
        child: item.imageUrl == null
            ? placeholder
            : Image.network(item.imageUrl!, fit: BoxFit.cover, errorBuilder: (_, _, _) => placeholder),
      ),
    );
  }
}

/// [-] 2 [+]
class QtyStepper extends StatelessWidget {
  const QtyStepper({super.key, required this.qty, required this.onAdd, required this.onRemove});
  final int qty;
  final VoidCallback onAdd;
  final VoidCallback onRemove;

  @override
  Widget build(BuildContext context) {
    final b = context.brand;
    final text = Theme.of(context).textTheme;
    Widget btn(IconData icon, VoidCallback? onTap, String label) => Semantics(
          button: true,
          label: label,
          child: InkResponse(
            onTap: onTap == null
                ? null
                : () {
                    HapticFeedback.selectionClick();
                    onTap();
                  },
            radius: 22,
            child: SizedBox.square(dimension: 36, child: Icon(icon, size: 20, color: b.onPrimary)),
          ),
        );
    return Container(
      decoration: BoxDecoration(color: b.primary, borderRadius: BorderRadius.circular(LcRadius.full)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          btn(qty == 1 ? Icons.delete_outline_rounded : Icons.remove_rounded, onRemove, '-'),
          SizedBox(
            width: 24,
            child: Text('$qty', textAlign: TextAlign.center, style: text.titleSmall?.copyWith(color: b.onPrimary, fontWeight: FontWeight.w700)),
          ),
          btn(Icons.add_rounded, qty >= CartNotifier.maxQty ? null : onAdd, '+'),
        ],
      ),
    );
  }
}

class _CartBar extends StatelessWidget {
  const _CartBar({required this.cart, required this.branchId});
  final Cart cart;
  final String branchId;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final b = context.brand;
    final text = Theme.of(context).textTheme;
    return AnimatedSlide(
      duration: const Duration(milliseconds: 250),
      curve: Curves.easeOutCubic,
      offset: cart.isEmpty ? const Offset(0, 1.2) : Offset.zero,
      child: SafeArea(
        minimum: const EdgeInsets.fromLTRB(LcSpacing.lg, 0, LcSpacing.lg, LcSpacing.md),
        child: Material(
          color: b.primary,
          borderRadius: BorderRadius.circular(LcRadius.lg),
          elevation: 6,
          child: InkWell(
            borderRadius: BorderRadius.circular(LcRadius.lg),
            onTap: cart.isEmpty ? null : () => context.push('/order/$branchId/cart'),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: LcSpacing.lg, vertical: LcSpacing.md),
              child: Row(
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                    decoration: BoxDecoration(color: b.onPrimary.withValues(alpha: 0.18), borderRadius: BorderRadius.circular(LcRadius.sm)),
                    child: Text('${cart.count}', style: text.titleSmall?.copyWith(color: b.onPrimary, fontWeight: FontWeight.w700)),
                  ),
                  const SizedBox(width: LcSpacing.md),
                  Expanded(child: Text(l.cartView, style: text.titleSmall?.copyWith(color: b.onPrimary, fontWeight: FontWeight.w700))),
                  Text(formatEgp(cart.total), style: text.titleSmall?.copyWith(color: b.onPrimary, fontWeight: FontWeight.w700)),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
