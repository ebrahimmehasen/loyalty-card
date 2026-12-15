import 'package:flutter_test/flutter_test.dart';
import 'package:loyalty_card/features/nearby/data/region_planner.dart';

BranchSpot spot(int i, double lat, double lng) => BranchSpot(id: 'b$i', lat: lat, lng: lng, radiusMeters: 300);

void main() {
  const cairo = (lat: 30.0444, lng: 31.2357);

  test('distanceMeters ≈ known distance (downtown → Zamalek ≈ 2.5 km)', () {
    expect(distanceMeters(30.0444, 31.2357, 30.0626, 31.2197), closeTo(2500, 150));
  });

  test('20 or fewer branches: all of them, no refresh region', () {
    final all = [for (var i = 0; i < 20; i++) spot(i, 30 + i * 0.01, 31)];
    final plan = planRegions(all, cairo);
    expect(plan.branches, hasLength(20));
    expect(plan.refreshRadius, isNull);
  });

  test('more than 20: nearest 19 + refresh region (stays within the iOS limit)', () {
    // 40 فرع على خط بعيد عن القاهرة بالتدريج
    final all = [for (var i = 39; i >= 0; i--) spot(i, 30.0444 + i * 0.01, 31.2357)];
    final plan = planRegions(all, cairo);
    expect(plan.branches, hasLength(19));
    expect(plan.branches.map((b) => b.id), [for (var i = 0; i < 19; i++) 'b$i']);
    expect(plan.refreshCenter, cairo);
    // أبعد فرع متسجّل ≈ 20 كم ← نص المسافة ≈ 10 كم
    expect(plan.refreshRadius, closeTo(10000, 300));
    expect(plan.branches.length + 1, lessThanOrEqualTo(maxRegions));
  });

  test('refresh radius is clamped to 1–20 km', () {
    final close = [for (var i = 0; i < 25; i++) spot(i, 30.0444 + i * 0.0001, 31.2357)];
    expect(planRegions(close, cairo).refreshRadius, 1000);
    final far = [for (var i = 0; i < 25; i++) spot(i, 30.0444 + i * 0.5, 31.2357)];
    expect(planRegions(far, cairo).refreshRadius, 20000);
  });

  test('unknown location: 19 regions, no refresh', () {
    final all = [for (var i = 0; i < 30; i++) spot(i, 30, 31)];
    final plan = planRegions(all, null);
    expect(plan.branches, hasLength(19));
    expect(plan.refreshRadius, isNull);
  });
}
