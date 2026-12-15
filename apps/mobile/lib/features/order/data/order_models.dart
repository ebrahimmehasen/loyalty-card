import 'package:cloud_firestore/cloud_firestore.dart';

/// فرع في شاشة اختيار الفرع
class BranchSummary {
  const BranchSummary({
    required this.id,
    required this.brandId,
    required this.name,
    required this.address,
    required this.lat,
    required this.lng,
    required this.openingHours,
  });

  final String id;
  final String brandId;
  final String name;
  final String address;
  final double lat;
  final double lng;
  final Map<String, ({String open, String close})?> openingHours;

  factory BranchSummary.fromDoc(DocumentSnapshot<Map<String, dynamic>> d) {
    final m = d.data() ?? const {};
    final loc = m['location'] as GeoPoint?;
    final hoursRaw = Map<String, dynamic>.from(m['openingHours'] as Map? ?? const {});
    return BranchSummary(
      id: d.id,
      brandId: m['brandId'] as String? ?? '',
      name: m['name'] as String? ?? '',
      address: m['address'] as String? ?? '',
      lat: loc?.latitude ?? 0,
      lng: loc?.longitude ?? 0,
      openingHours: {
        for (final e in hoursRaw.entries)
          e.key: e.value is Map
              ? (open: (e.value as Map)['open'] as String? ?? '00:00', close: (e.value as Map)['close'] as String? ?? '00:00')
              : null,
      },
    );
  }

  /// نفس منطق isOpenAt في functions/src/lib/time.ts (السيرفر هو الحكم النهائي)
  bool isOpenAt(DateTime cairoNow) {
    if (openingHours.isEmpty) return true;
    const days = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
    final day = days[cairoNow.weekday - 1];
    final yesterday = days[(cairoNow.weekday + 5) % 7];
    final now = cairoNow.hour * 60 + cairoNow.minute;
    int toMin(String s) {
      final p = s.split(':');
      return int.parse(p[0]) * 60 + int.parse(p[1]);
    }

    final t = openingHours[day];
    if (t != null) {
      final o = toMin(t.open), c = toMin(t.close);
      if (c > o ? (now >= o && now < c) : now >= o) return true;
    }
    final y = openingHours[yesterday];
    if (y != null) {
      final o = toMin(y.open), c = toMin(y.close);
      if (c <= o && now < c) return true;
    }
    return false;
  }

  /// مواعيد النهارده للعرض
  ({String open, String close})? todayHours(DateTime cairoNow) {
    const days = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
    return openingHours[days[cairoNow.weekday - 1]];
  }
}

class MenuCategory {
  const MenuCategory({required this.id, required this.name, required this.order, required this.isAvailable});
  final String id;
  final String name;
  final int order;
  final bool isAvailable;

  factory MenuCategory.fromDoc(DocumentSnapshot<Map<String, dynamic>> d) {
    final m = d.data() ?? const {};
    return MenuCategory(
      id: d.id,
      name: m['name'] as String? ?? '',
      order: (m['order'] as num?)?.toInt() ?? 0,
      isAvailable: m['isAvailable'] as bool? ?? true,
    );
  }
}

class MenuItem {
  const MenuItem({
    required this.id,
    required this.categoryId,
    required this.name,
    required this.description,
    required this.price,
    required this.isAvailable,
    required this.order,
    this.imageUrl,
  });

  final String id;
  final String categoryId;
  final String name;
  final String description;
  final num price;
  final bool isAvailable;
  final int order;
  final String? imageUrl;

  factory MenuItem.fromDoc(DocumentSnapshot<Map<String, dynamic>> d) {
    final m = d.data() ?? const {};
    final img = m['imageUrl'] as String?;
    return MenuItem(
      id: d.id,
      categoryId: m['categoryId'] as String? ?? '',
      name: m['name'] as String? ?? '',
      description: m['description'] as String? ?? '',
      price: m['price'] as num? ?? 0,
      isAvailable: m['isAvailable'] as bool? ?? true,
      order: (m['order'] as num?)?.toInt() ?? 0,
      imageUrl: img == null || img.isEmpty ? null : img,
    );
  }
}

/// قسم في المنيو بأصنافه (مترتبين)
class MenuSection {
  const MenuSection(this.category, this.items);
  final MenuCategory category;
  final List<MenuItem> items;
}

enum OrderStatus { pending, accepted, ready, completed, cancelled }

class OrderLine {
  const OrderLine({required this.itemId, required this.name, required this.price, required this.qty, this.note});
  final String itemId;
  final String name;
  final num price;
  final int qty;
  final String? note;
}

class CustomerOrder {
  const CustomerOrder({
    required this.id,
    required this.brandId,
    required this.brandName,
    required this.branchId,
    required this.branchName,
    required this.items,
    required this.total,
    required this.status,
    required this.pointsAwarded,
    required this.history,
    this.notes,
    this.createdAt,
  });

  final String id;
  final String brandId;
  final String brandName;
  final String branchId;
  final String branchName;
  final List<OrderLine> items;
  final num total;
  final OrderStatus status;
  final bool pointsAwarded;
  final Map<OrderStatus, DateTime> history;
  final String? notes;
  final DateTime? createdAt;

  bool get isOpen => status == OrderStatus.pending || status == OrderStatus.accepted || status == OrderStatus.ready;
  int get itemCount => items.fold(0, (s, l) => s + l.qty);

  static OrderStatus parseStatus(String? s) =>
      OrderStatus.values.firstWhere((v) => v.name == s, orElse: () => OrderStatus.pending);

  factory CustomerOrder.fromDoc(DocumentSnapshot<Map<String, dynamic>> d) {
    final m = d.data() ?? const {};
    final history = <OrderStatus, DateTime>{};
    for (final h in (m['statusHistory'] as List? ?? const [])) {
      final at = (h as Map)['at'];
      if (at is Timestamp) history[parseStatus(h['status'] as String?)] = at.toDate();
    }
    return CustomerOrder(
      id: d.id,
      brandId: m['brandId'] as String? ?? '',
      brandName: m['brandName'] as String? ?? '',
      branchId: m['branchId'] as String? ?? '',
      branchName: m['branchName'] as String? ?? '',
      items: [
        for (final l in (m['items'] as List? ?? const []))
          OrderLine(
            itemId: (l as Map)['itemId'] as String? ?? '',
            name: l['name'] as String? ?? '',
            price: l['price'] as num? ?? 0,
            qty: (l['qty'] as num?)?.toInt() ?? 1,
            note: l['note'] as String?,
          ),
      ],
      total: m['total'] as num? ?? 0,
      status: parseStatus(m['status'] as String?),
      pointsAwarded: m['pointsAwarded'] as bool? ?? false,
      history: history,
      notes: m['notes'] as String?,
      createdAt: (m['createdAt'] as Timestamp?)?.toDate(),
    );
  }
}

/// الوقت بتوقيت القاهرة (مصر بتطبّق التوقيت الصيفي من آخر جمعة في أبريل لآخر خميس في أكتوبر).
/// للعرض بس (مفتوح/مقفول)؛ السيرفر بيتأكد بـ Intl و Africa/Cairo.
DateTime cairoNow([DateTime? utcNow]) {
  final u = (utcNow ?? DateTime.now()).toUtc();
  DateTime lastWeekday(int year, int month, int weekday) {
    var d = DateTime.utc(year, month + 1, 0);
    while (d.weekday != weekday) {
      d = d.subtract(const Duration(days: 1));
    }
    return d;
  }

  final dstStart = lastWeekday(u.year, 4, DateTime.friday); // 00:00 محلي
  final dstEnd = lastWeekday(u.year, 10, DateTime.thursday).add(const Duration(hours: 24)); // 24:00 محلي
  final standard = u.add(const Duration(hours: 2));
  final inDst = standard.isAfter(dstStart) && standard.isBefore(dstEnd);
  final local = u.add(Duration(hours: inDst ? 3 : 2));
  // DateTime "محلي" بأرقام القاهرة (من غير timezone)
  return DateTime(local.year, local.month, local.day, local.hour, local.minute);
}

/// "55 ج.م" / "12.50 ج.م"
String formatEgp(num v, {String currency = 'ج.م'}) {
  final s = v == v.roundToDouble() ? v.toInt().toString() : v.toStringAsFixed(2);
  return '$s $currency';
}
