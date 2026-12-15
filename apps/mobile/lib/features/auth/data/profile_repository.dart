import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_storage/firebase_storage.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../domain/user_profile.dart';
import 'auth_repository.dart';

class ProfileUploadException implements Exception {
  const ProfileUploadException(this.cause);
  final Object cause;
}

class ProfileRepository {
  ProfileRepository(this._db, this._storage);
  final FirebaseFirestore _db;
  final FirebaseStorage _storage;

  DocumentReference<Map<String, dynamic>> _doc(String uid) => _db.collection('users').doc(uid);

  Stream<UserProfile?> watch(String uid) =>
      _doc(uid).snapshots().map((s) => s.exists ? UserProfile.fromDoc(s) : null);

  /// يرفع الصورة على users/{uid}/avatar.jpg ويرجّع الرابط.
  Future<String> uploadAvatar(String uid, Uint8List bytes) async {
    try {
      final ref = _storage.ref('users/$uid/avatar.jpg');
      await ref.putData(bytes, SettableMetadata(contentType: 'image/jpeg', cacheControl: 'public,max-age=86400'));
      return await ref.getDownloadURL();
    } catch (e) {
      throw ProfileUploadException(e);
    }
  }

  /// أول مرة: بيعمل مستند العميل. الحقول لازم تطابق firestore.rules بالظبط.
  Future<void> createCustomerProfile({
    required String uid,
    required String phoneE164,
    required String name,
    required bool notificationsOptIn,
    String? photoUrl,
  }) {
    return _doc(uid).set({
      'name': name.trim(),
      'phone': phoneE164,
      'photoUrl': ?photoUrl,
      'role': 'customer',
      'fcmTokens': <String>[],
      'notificationsOptIn': notificationsOptIn,
      'createdAt': FieldValue.serverTimestamp(),
    });
  }
}

final profileRepositoryProvider =
    Provider((_) => ProfileRepository(FirebaseFirestore.instance, FirebaseStorage.instance));

/// بروفايل المستخدم الحالي (null لو لسه مكمّلش بياناته).
final currentProfileProvider = StreamProvider<UserProfile?>((ref) {
  final user = ref.watch(authStateProvider).value;
  if (user == null) return Stream.value(null);
  return ref.watch(profileRepositoryProvider).watch(user.uid);
});
