import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import 'package:native_geofence/native_geofence.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../core/firebase_init.dart';
import 'region_planner.dart';

const _kEnabled = 'nearby.enabled';
const _kPrompted = 'nearby.prompted';
const _branchPrefix = 'b:';
const _refreshId = 'refresh';

enum NearbyStatus { unsupported, off, needsAlways, on }

enum EnableResult { enabled, deniedLocation, deniedAlways, unsupported }

/// إشعار القرب: Geofence حوالين فروع البراندات اللي العميل عنده فيها كارت.
/// لما يدخل نطاق فرع، الـ callback (حتى والتطبيق مقفول) بينادي `onNearBranch`،
/// والسيرفر هو اللي يقرر يبعت إشعار ولا لأ.
class NearbyService {
  static bool get isSupported =>
      !kIsWeb && (defaultTargetPlatform == TargetPlatform.android || defaultTargetPlatform == TargetPlatform.iOS);

  Future<bool> wasPrompted() async => (await SharedPreferences.getInstance()).getBool(_kPrompted) ?? false;
  Future<void> markPrompted() async => (await SharedPreferences.getInstance()).setBool(_kPrompted, true);

  Future<NearbyStatus> status() async {
    if (!isSupported) return NearbyStatus.unsupported;
    final on = (await SharedPreferences.getInstance()).getBool(_kEnabled) ?? false;
    if (!on) return NearbyStatus.off;
    return await Permission.locationAlways.isGranted ? NearbyStatus.on : NearbyStatus.needsAlways;
  }

  /// الخطوة التانية بعد شاشة الشرح: صلاحية اللوكيشن (وقت الاستخدام ← دايماً) ثم تسجيل الفروع
  Future<EnableResult> enable() async {
    await markPrompted();
    if (!isSupported) return EnableResult.unsupported;
    if (!(await Permission.locationWhenInUse.request()).isGranted) return EnableResult.deniedLocation;
    // Android 11+ بيفتح صفحة الإعدادات، وiOS بيعرض "Change to Always Allow"
    if (!(await Permission.locationAlways.request()).isGranted) return EnableResult.deniedAlways;
    await (await SharedPreferences.getInstance()).setBool(_kEnabled, true);
    await NativeGeofenceManager.instance.initialize();
    await syncRegions();
    return EnableResult.enabled;
  }

  Future<void> disable() async {
    await (await SharedPreferences.getInstance()).setBool(_kEnabled, false);
    if (isSupported) await NativeGeofenceManager.instance.removeAllGeofences();
  }

  /// مع كل فتح للتطبيق أو كارت جديد: لو مفعّل، حدّث الفروع
  Future<void> syncIfEnabled() async {
    if (await status() != NearbyStatus.on) return;
    try {
      await NativeGeofenceManager.instance.initialize();
      await syncRegions();
    } catch (e) {
      debugPrint('nearby: sync failed $e');
    }
  }
}

final nearbyServiceProvider = Provider((_) => NearbyService());

// ---------------------------------------------------------------------------
// بيشتغل في الـ isolate الأساسي وفي الخلفية (callback الـ Geofence)
// ---------------------------------------------------------------------------

/// أقرب فروع البراندات اللي العميل عنده فيها كارت ← Geofences (أقصى 20)
Future<void> syncRegions({({double lat, double lng})? at}) async {
  final uid = FirebaseAuth.instance.currentUser?.uid;
  final manager = NativeGeofenceManager.instance;
  if (uid == null) {
    await manager.removeAllGeofences();
    return;
  }
  final db = FirebaseFirestore.instance;
  final cards = await db.collection('cards').where('uid', isEqualTo: uid).get();
  final brandIds = {for (final c in cards.docs) c.data()['brandId'] as String};

  final spots = <BranchSpot>[];
  final ids = brandIds.toList();
  for (var i = 0; i < ids.length; i += 30) {
    final snap = await db
        .collection('branches')
        .where('brandId', whereIn: ids.sublist(i, i + 30 > ids.length ? ids.length : i + 30))
        .where('isActive', isEqualTo: true)
        .get();
    for (final d in snap.docs) {
      final loc = d.data()['location'] as GeoPoint?;
      if (loc == null) continue;
      final r = (d.data()['radiusMeters'] as num?)?.toDouble() ?? 300;
      spots.add(BranchSpot(id: d.id, lat: loc.latitude, lng: loc.longitude, radiusMeters: r < minGeofenceRadius ? minGeofenceRadius : r));
    }
  }

  final plan = planRegions(spots, at ?? await _whereAmI());
  await manager.removeAllGeofences();
  for (final b in plan.branches) {
    await manager.createGeofence(
      Geofence(
        id: '$_branchPrefix${b.id}',
        location: Location(latitude: b.lat, longitude: b.lng),
        radiusMeters: b.radiusMeters,
        triggers: const {GeofenceEvent.enter},
        // لو هو جوه الفرع وقت التسجيل مانبعتش "إنت قريب"
        iosSettings: const IosGeofenceSettings(initialTrigger: false),
        androidSettings: const AndroidGeofenceSettings(
          initialTriggers: {},
          notificationResponsiveness: Duration(minutes: 1),
        ),
      ),
      nearbyGeofenceCallback,
    );
  }
  final c = plan.refreshCenter;
  if (c != null && plan.refreshRadius != null) {
    await manager.createGeofence(
      Geofence(
        id: _refreshId,
        location: Location(latitude: c.lat, longitude: c.lng),
        radiusMeters: plan.refreshRadius!,
        triggers: const {GeofenceEvent.exit},
        iosSettings: const IosGeofenceSettings(initialTrigger: false),
        androidSettings: const AndroidGeofenceSettings(initialTriggers: {}),
      ),
      nearbyGeofenceCallback,
    );
  }
  debugPrint('nearby: ${plan.branches.length} branches registered (of ${spots.length})');
}

Future<({double lat, double lng})?> _whereAmI() async {
  try {
    final p = await Geolocator.getCurrentPosition(
      locationSettings: const LocationSettings(accuracy: LocationAccuracy.medium, timeLimit: Duration(seconds: 10)),
    );
    return (lat: p.latitude, lng: p.longitude);
  } catch (_) {
    final last = await Geolocator.getLastKnownPosition();
    return last == null ? null : (lat: last.latitude, lng: last.longitude);
  }
}

/// callback الـ Geofence: بيتنفّذ في الخلفية حتى والتطبيق مقفول.
/// iOS بيستنى 60 ثانية بس، فكل حاجة ليها timeout.
@pragma('vm:entry-point')
Future<void> nearbyGeofenceCallback(GeofenceCallbackParams params) async {
  try {
    await initFirebase();
    final user = await FirebaseAuth.instance
        .authStateChanges()
        .first
        .timeout(const Duration(seconds: 10), onTimeout: () => null);
    if (user == null) {
      await NativeGeofenceManager.instance.removeAllGeofences();
      return;
    }

    final at = params.location == null ? null : (lat: params.location!.latitude, lng: params.location!.longitude);
    if (params.event == GeofenceEvent.exit && params.geofences.any((g) => g.id == _refreshId)) {
      await syncRegions(at: at).timeout(const Duration(seconds: 40));
      return;
    }
    if (params.event != GeofenceEvent.enter) return;

    for (final g in params.geofences.where((g) => g.id.startsWith(_branchPrefix))) {
      await appFunctions().httpsCallable('onNearBranch').call<Object?>({
        'branchId': g.id.substring(_branchPrefix.length),
        if (at != null) 'lat': at.lat,
        if (at != null) 'lng': at.lng,
      }).timeout(const Duration(seconds: 20));
    }
  } catch (e) {
    debugPrint('nearby: callback failed $e');
  }
}
