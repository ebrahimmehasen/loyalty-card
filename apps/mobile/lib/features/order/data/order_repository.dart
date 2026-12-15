import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/firebase_init.dart';
import '../../auth/data/auth_repository.dart';
import 'order_models.dart';

enum OrderFailureCode { branchInactive, branchClosed, itemUnavailable, tooManyOpen, network, unknown }

class OrderFailure implements Exception {
  const OrderFailure(this.code, {this.itemNames = const [], this.itemIds = const []});
  final OrderFailureCode code;
  final List<String> itemNames;
  final List<String> itemIds;
}

class CartLineInput {
  const CartLineInput(this.itemId, this.qty, [this.note]);
  final String itemId;
  final int qty;
  final String? note;
}

class OrderRepository {
  OrderRepository(this._db, this._functions);
  final FirebaseFirestore _db;
  final FirebaseFunctions _functions;

  Stream<List<BranchSummary>> watchBranches() => _db
      .collection('branches')
      .where('isActive', isEqualTo: true)
      .snapshots()
      .map((s) => s.docs.map(BranchSummary.fromDoc).toList());

  Stream<BranchSummary?> watchBranch(String id) =>
      _db.doc('branches/$id').snapshots().map((d) => d.exists ? BranchSummary.fromDoc(d) : null);

  /// المنيو مترتب: الأقسام المتاحة وجواها كل الأصناف (حتى المش متاحة، بتتعرض رمادي)
  Stream<List<MenuSection>> watchMenu(String branchId) {
    final cats = _db.collection('menus/$branchId/categories').snapshots();
    final items = _db.collection('menus/$branchId/items').snapshots();
    return combineLatest2(cats, items, (c, i) {
          final categories = c.docs.map(MenuCategory.fromDoc).where((x) => x.isAvailable).toList()
            ..sort((a, b) => a.order.compareTo(b.order));
          final all = i.docs.map(MenuItem.fromDoc).toList()..sort((a, b) => a.order.compareTo(b.order));
          return [
            for (final cat in categories)
              if (all.any((x) => x.categoryId == cat.id)) MenuSection(cat, all.where((x) => x.categoryId == cat.id).toList()),
          ];
        });
  }

  Stream<CustomerOrder?> watchOrder(String id) =>
      _db.doc('orders/$id').snapshots().map((d) => d.exists ? CustomerOrder.fromDoc(d) : null);

  Stream<List<CustomerOrder>> watchOpenOrders(String uid) => _db
      .collection('orders')
      .where('uid', isEqualTo: uid)
      .where('status', whereIn: ['pending', 'accepted', 'ready'])
      .orderBy('createdAt', descending: true)
      .limit(5)
      .snapshots()
      .map((s) => s.docs.map(CustomerOrder.fromDoc).toList());

  Future<String> createOrder({required String branchId, required List<CartLineInput> lines, String? notes}) async {
    try {
      final res = await _functions.httpsCallable('createOrder').call<Map<String, dynamic>>({
        'branchId': branchId,
        'items': [
          for (final l in lines) {'itemId': l.itemId, 'qty': l.qty, if (l.note != null && l.note!.isNotEmpty) 'note': l.note},
        ],
        if (notes != null && notes.trim().isNotEmpty) 'notes': notes.trim(),
      });
      return Map<String, dynamic>.from(res.data)['orderId'] as String;
    } on FirebaseFunctionsException catch (e) {
      if (e.code == 'unavailable' || e.code == 'deadline-exceeded') throw const OrderFailure(OrderFailureCode.network);
      final d = e.details is Map ? Map<String, dynamic>.from(e.details as Map) : const <String, dynamic>{};
      switch (d['code'] ?? e.message) {
        case 'BRANCH_INACTIVE':
          throw const OrderFailure(OrderFailureCode.branchInactive);
        case 'BRANCH_CLOSED':
          throw const OrderFailure(OrderFailureCode.branchClosed);
        case 'TOO_MANY_OPEN_ORDERS':
          throw const OrderFailure(OrderFailureCode.tooManyOpen);
        case 'ITEM_UNAVAILABLE':
          throw OrderFailure(
            OrderFailureCode.itemUnavailable,
            itemNames: [for (final n in (d['names'] as List? ?? const [])) '$n'],
            itemIds: [for (final n in (d['itemIds'] as List? ?? const [])) '$n'],
          );
      }
      throw const OrderFailure(OrderFailureCode.unknown);
    }
  }

  /// العميل يلغي طلبه وهو لسه pending (القواعد بتمنع أي حاجة تانية)
  Future<void> cancel(String orderId) =>
      _db.doc('orders/$orderId').update({'status': 'cancelled', 'updatedAt': FieldValue.serverTimestamp()});
}

final orderRepositoryProvider = Provider((_) => OrderRepository(FirebaseFirestore.instance, appFunctions()));

final branchesProvider = StreamProvider<List<BranchSummary>>((ref) => ref.watch(orderRepositoryProvider).watchBranches());

final branchProvider = StreamProvider.family<BranchSummary?, String>(
  (ref, id) => ref.watch(orderRepositoryProvider).watchBranch(id),
);

final menuProvider = StreamProvider.family<List<MenuSection>, String>(
  (ref, branchId) => ref.watch(orderRepositoryProvider).watchMenu(branchId),
);

final orderProvider = StreamProvider.family<CustomerOrder?, String>(
  (ref, id) => ref.watch(orderRepositoryProvider).watchOrder(id),
);

final openOrdersProvider = StreamProvider<List<CustomerOrder>>((ref) {
  final uid = ref.watch(authStateProvider).value?.uid;
  if (uid == null) return Stream.value(const []);
  return ref.watch(orderRepositoryProvider).watchOpenOrders(uid);
});

/// آخر قيمة من الاتنين كل ما أي واحد فيهم يتغيّر (أول ما الاتنين يبعتوا)
Stream<R> combineLatest2<A, B, R>(Stream<A> a, Stream<B> b, R Function(A, B) combine) {
  late StreamController<R> ctrl;
  StreamSubscription<A>? sa;
  StreamSubscription<B>? sb;
  A? va;
  B? vb;
  var hasA = false, hasB = false;
  void emit() {
    if (hasA && hasB) ctrl.add(combine(va as A, vb as B));
  }

  ctrl = StreamController<R>(
    onListen: () {
      sa = a.listen((v) {
        va = v;
        hasA = true;
        emit();
      }, onError: ctrl.addError);
      sb = b.listen((v) {
        vb = v;
        hasB = true;
        emit();
      }, onError: ctrl.addError);
    },
    onCancel: () async {
      await sa?.cancel();
      await sb?.cancel();
    },
  );
  return ctrl.stream;
}
