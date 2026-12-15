import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';

import '../../../core/env.dart';

enum LocationFailure { serviceDisabled, denied, deniedForever, timeout }

class LocationException implements Exception {
  const LocationException(this.failure);
  final LocationFailure failure;
}

class LatLng {
  const LatLng(this.lat, this.lng);
  final double lat;
  final double lng;
}

/// اللوكيشن الحالي عشان نتأكد إن العميل جوه الفرع.
class LocationService {
  /// للتجربة بس (Debug أو على الـ Emulator، مش على المشروع الحقيقي):
  /// --dart-define=FAKE_LOCATION=30.0444,31.2357
  static const _fake = String.fromEnvironment('FAKE_LOCATION');

  Future<LatLng> current() async {
    if ((kDebugMode || Env.useEmulators) && _fake.isNotEmpty) {
      final p = _fake.split(',').map(double.parse).toList();
      return LatLng(p[0], p[1]);
    }

    if (!await Geolocator.isLocationServiceEnabled()) {
      throw const LocationException(LocationFailure.serviceDisabled);
    }
    var perm = await Geolocator.checkPermission();
    if (perm == LocationPermission.denied) perm = await Geolocator.requestPermission();
    if (perm == LocationPermission.deniedForever) throw const LocationException(LocationFailure.deniedForever);
    if (perm == LocationPermission.denied) throw const LocationException(LocationFailure.denied);

    try {
      final pos = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(accuracy: LocationAccuracy.high, timeLimit: Duration(seconds: 15)),
      );
      return LatLng(pos.latitude, pos.longitude);
    } on Exception {
      // آخر مكان معروف أحسن من ولا حاجة لو الـ GPS بطيء جوه المبنى
      final last = await Geolocator.getLastKnownPosition();
      if (last != null) return LatLng(last.latitude, last.longitude);
      throw const LocationException(LocationFailure.timeout);
    }
  }

  Future<void> openAppSettings() => Geolocator.openAppSettings();
  Future<void> openLocationSettings() => Geolocator.openLocationSettings();
}

final locationServiceProvider = Provider((_) => LocationService());
