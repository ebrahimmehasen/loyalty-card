import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:loyalty_card/features/order/data/cart.dart';
import 'package:loyalty_card/features/order/data/order_models.dart';

MenuItem item(String id, num price) =>
    MenuItem(id: id, categoryId: 'c', name: id, description: '', price: price, isAvailable: true, order: 0);

BranchSummary branch(Map<String, ({String open, String close})?> hours) =>
    BranchSummary(id: 'b', brandId: 'x', name: 'b', address: '', lat: 0, lng: 0, openingHours: hours);

void main() {
  group('cairoNow', () {
    test('winter is UTC+2', () {
      expect(cairoNow(DateTime.utc(2026, 12, 15, 10)), DateTime(2026, 12, 15, 12));
    });
    test('summer (DST) is UTC+3', () {
      expect(cairoNow(DateTime.utc(2026, 7, 1, 10)), DateTime(2026, 7, 1, 13));
    });
  });

  group('isOpenAt (same cases as functions/test/order.test.ts)', () {
    final tueNoon = DateTime(2026, 12, 15, 12); // ثلاثاء
    final wed0130 = DateTime(2026, 12, 16, 1, 30);
    test('no hours = open', () => expect(branch({}).isOpenAt(tueNoon), isTrue));
    test('inside / outside', () {
      expect(branch({'tue': (open: '08:00', close: '23:00')}).isOpenAt(tueNoon), isTrue);
      expect(branch({'tue': (open: '14:00', close: '23:00')}).isOpenAt(tueNoon), isFalse);
    });
    test('closed day', () => expect(branch({'tue': null, 'wed': (open: '08:00', close: '23:00')}).isOpenAt(tueNoon), isFalse));
    test('crossing midnight', () {
      expect(branch({'tue': (open: '18:00', close: '02:00'), 'wed': null}).isOpenAt(wed0130), isTrue);
      expect(branch({'tue': (open: '18:00', close: '01:00'), 'wed': null}).isOpenAt(wed0130), isFalse);
    });
  });

  group('cart', () {
    late ProviderContainer c;
    setUp(() => c = ProviderContainer());
    tearDown(() => c.dispose());
    CartNotifier n() => c.read(cartProvider.notifier);

    test('add / remove / total / count', () {
      n().openBranch('b1');
      n().add(item('latte', 55));
      n().add(item('latte', 55));
      n().add(item('tea', 12.5));
      expect(c.read(cartProvider).count, 3);
      expect(c.read(cartProvider).total, 122.5);
      n().remove('latte');
      n().remove('tea');
      expect(c.read(cartProvider).lines.keys, ['latte']);
      expect(c.read(cartProvider).toInput().single.qty, 1);
    });

    test('caps at the server max quantity', () {
      n().openBranch('b1');
      for (var i = 0; i < 30; i++) {
        n().add(item('latte', 55));
      }
      expect(c.read(cartProvider).qtyOf('latte'), CartNotifier.maxQty);
    });

    test('another branch starts a fresh cart; same branch keeps it', () {
      n().openBranch('b1');
      n().add(item('latte', 55));
      n().openBranch('b1');
      expect(c.read(cartProvider).count, 1);
      n().openBranch('b2');
      expect(c.read(cartProvider).isEmpty, isTrue);
    });

    test('drop unavailable items, keep notes', () {
      n().openBranch('b1');
      n().add(item('latte', 55));
      n().add(item('mocha', 60));
      n().setNote('latte', 'من غير سكر');
      n().setNotes('بسرعة');
      n().drop(['mocha']);
      final cart = c.read(cartProvider);
      expect(cart.lines.keys, ['latte']);
      expect(cart.lines['latte']!.note, 'من غير سكر');
      expect(cart.notes, 'بسرعة');
    });
  });

  test('formatEgp', () {
    expect(formatEgp(55), '55 ج.م');
    expect(formatEgp(12.5), '12.50 ج.م');
  });
}
