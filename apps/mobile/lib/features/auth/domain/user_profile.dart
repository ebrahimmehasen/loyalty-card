import 'package:cloud_firestore/cloud_firestore.dart';

/// users/{uid} — الحقول في docs/data-model.md
class UserProfile {
  const UserProfile({
    required this.uid,
    required this.name,
    this.phone,
    this.photoUrl,
    this.role = 'customer',
    this.notificationsOptIn = false,
    this.fcmTokens = const [],
  });

  final String uid;
  final String name;
  final String? phone;
  final String? photoUrl;
  final String role;
  final bool notificationsOptIn;
  final List<String> fcmTokens;

  String get firstName => name.trim().split(RegExp(r'\s+')).first;

  factory UserProfile.fromDoc(DocumentSnapshot<Map<String, dynamic>> doc) {
    final d = doc.data()!;
    return UserProfile(
      uid: doc.id,
      name: d['name'] as String? ?? '',
      phone: d['phone'] as String?,
      photoUrl: d['photoUrl'] as String?,
      role: d['role'] as String? ?? 'customer',
      notificationsOptIn: d['notificationsOptIn'] as bool? ?? false,
      fcmTokens: List<String>.from(d['fcmTokens'] as List? ?? const []),
    );
  }
}
