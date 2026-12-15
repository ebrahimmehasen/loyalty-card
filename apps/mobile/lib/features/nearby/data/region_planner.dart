import 'dart:math' as math;

/// فرع مرشّح لـ Geofence
class BranchSpot {
  const BranchSpot({required this.id, required this.lat, required this.lng, required this.radiusMeters});
  final String id;
  final double lat;
  final double lng;
  final double radiusMeters;
}

/// الخطة: الفروع اللي هتتسجّل، ودايرة "تحديث" حوالين العميل لو في فروع أكتر من الحد.
class RegionPlan {
  const RegionPlan(this.branches, {this.refreshCenter, this.refreshRadius});
  final List<BranchSpot> branches;
  final ({double lat, double lng})? refreshCenter;
  final double? refreshRadius;
}

/// iOS بيسمح بـ 20 منطقة بس للتطبيق كله
const maxRegions = 20;

/// أقل نصف قطر للـ Geofence: الأنظمة بتتعامل وحش مع أقل من 100 متر
const minGeofenceRadius = 100.0;

double distanceMeters(double lat1, double lng1, double lat2, double lng2) {
  const r = 6371000.0;
  double rad(double d) => d * math.pi / 180;
  final dLat = rad(lat2 - lat1), dLng = rad(lng2 - lng1);
  final a = math.pow(math.sin(dLat / 2), 2) + math.cos(rad(lat1)) * math.cos(rad(lat2)) * math.pow(math.sin(dLng / 2), 2);
  return 2 * r * math.asin(math.sqrt(a));
}

/// أقرب الفروع للعميل (للبراندات اللي عنده فيها كارت).
///
/// لو الفروع أكتر من 20: بنسجّل أقرب 19 + دايرة "تحديث" حوالين مكان العميل.
/// لما يخرج منها بنعيد الحساب من مكانه الجديد. ده نفس فكرة Significant Location Change
/// بس بيشتغل بنفس الـ API على Android وiOS ومن غير صلاحية إضافية.
RegionPlan planRegions(List<BranchSpot> all, ({double lat, double lng})? at) {
  if (all.length <= maxRegions) return RegionPlan(all);
  if (at == null) {
    // من غير مكان: مانقدرش نرتّب، فأول 19 وخلاص (هيتصلّح أول ما نعرف المكان)
    return RegionPlan(all.take(maxRegions - 1).toList());
  }
  final sorted = [...all]..sort((a, b) => distanceMeters(at.lat, at.lng, a.lat, a.lng).compareTo(distanceMeters(at.lat, at.lng, b.lat, b.lng)));
  final chosen = sorted.take(maxRegions - 1).toList();
  final farthest = distanceMeters(at.lat, at.lng, chosen.last.lat, chosen.last.lng);
  // لما يتحرك نص المسافة لأبعد فرع متسجّل، الترتيب ممكن يتغيّر
  final refresh = (farthest / 2).clamp(1000.0, 20000.0);
  return RegionPlan(chosen, refreshCenter: at, refreshRadius: refresh);
}
