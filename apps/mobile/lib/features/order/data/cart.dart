import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'order_models.dart';
import 'order_repository.dart';

class CartLine {
  const CartLine(this.item, this.qty, {this.note = ''});
  final MenuItem item;
  final int qty;
  final String note;

  num get subtotal => item.price * qty;
  CartLine copyWith({int? qty, String? note}) => CartLine(item, qty ?? this.qty, note: note ?? this.note);
}

/// السلة لفرع واحد في المرة. لو العميل فتح فرع تاني، السلة بتتصفّر.
class Cart {
  const Cart({this.branchId, this.lines = const {}, this.notes = ''});
  final String? branchId;
  final Map<String, CartLine> lines; // itemId → line (بترتيب الإضافة)
  final String notes;

  int get count => lines.values.fold(0, (s, l) => s + l.qty);
  /// الإجمالي التقديري؛ السيرفر بيحسب الحقيقي من أسعاره
  num get total => lines.values.fold<num>(0, (s, l) => s + l.subtotal);
  bool get isEmpty => lines.isEmpty;
  int qtyOf(String itemId) => lines[itemId]?.qty ?? 0;

  List<CartLineInput> toInput() => [for (final l in lines.values) CartLineInput(l.item.id, l.qty, l.note.trim())];
}

class CartNotifier extends Notifier<Cart> {
  static const maxQty = 20; // نفس MAX_QTY في createOrder

  @override
  Cart build() => const Cart();

  void openBranch(String branchId) {
    if (state.branchId != branchId) state = Cart(branchId: branchId);
  }

  void add(MenuItem item) {
    final cur = state.lines[item.id];
    if ((cur?.qty ?? 0) >= maxQty) return;
    state = Cart(
      branchId: state.branchId,
      notes: state.notes,
      lines: {...state.lines, item.id: cur == null ? CartLine(item, 1) : cur.copyWith(qty: cur.qty + 1)},
    );
  }

  void remove(String itemId) {
    final cur = state.lines[itemId];
    if (cur == null) return;
    final lines = {...state.lines};
    if (cur.qty <= 1) {
      lines.remove(itemId);
    } else {
      lines[itemId] = cur.copyWith(qty: cur.qty - 1);
    }
    state = Cart(branchId: state.branchId, notes: state.notes, lines: lines);
  }

  void drop(Iterable<String> itemIds) {
    final lines = {...state.lines}..removeWhere((k, _) => itemIds.contains(k));
    state = Cart(branchId: state.branchId, notes: state.notes, lines: lines);
  }

  void setNote(String itemId, String note) {
    final cur = state.lines[itemId];
    if (cur == null) return;
    state = Cart(branchId: state.branchId, notes: state.notes, lines: {...state.lines, itemId: cur.copyWith(note: note)});
  }

  void setNotes(String notes) => state = Cart(branchId: state.branchId, lines: state.lines, notes: notes);

  void clear() => state = Cart(branchId: state.branchId);
}

final cartProvider = NotifierProvider<CartNotifier, Cart>(CartNotifier.new);
