import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../features/auth/data/auth_repository.dart';
import 'firebase_init.dart';
import '../l10n/gen/app_localizations.dart';

/// أقصى عدد أجهزة لكل عميل (نفس validTokens في firestore.rules)
const maxPushTokens = 10;

/// مفتاح الـ ScaffoldMessenger العام عشان نعرض إشعار وصل والتطبيق مفتوح
final rootMessengerKey = GlobalKey<ScaffoldMessengerState>();

/// إشعارات الطلبات (FCM): تسجيل توكن الجهاز وفتح الطلب لما العميل يدوس على الإشعار.
///
/// إشعارات الطلبات معاملات (Transactional) فبتوصل لأي حد طلب، وإذن الإشعارات بيتطلب
/// لما العميل يعمل أول طلب (مش أول ما يفتح التطبيق). `notificationsOptIn` للعروض والقرب بس.
class PushService {
  PushService(this._ref);
  final Ref _ref;
  StreamSubscription<String>? _registeredSub;
  String? _fid;
  final _subs = <StreamSubscription<RemoteMessage>>[];

  /// الويب محتاج VAPID key ومش هدفنا؛ الإشعارات للموبايل بس
  bool get _supported => !kIsWeb;

  FirebaseMessaging get _fcm => FirebaseMessaging.instance;

  /// بيطلب الإذن (لو لسه) ويسجّل الجهاز. بينادى بعد أول طلب.
  Future<void> requestAndRegister() async {
    if (!_supported) return;
    try {
      final s = await _fcm.requestPermission();
      if (s.authorizationStatus == AuthorizationStatus.denied) return;
      await _register();
    } catch (e) {
      debugPrint('push: register failed $e');
    }
  }

  /// من غير ما نسأل: لو الإذن متاح من قبل، سجّل الجهاز (مع كل فتح للتطبيق)
  Future<void> registerIfAllowed() async {
    if (!_supported) return;
    try {
      final s = await _fcm.getNotificationSettings();
      if (s.authorizationStatus == AuthorizationStatus.authorized ||
          s.authorizationStatus == AuthorizationStatus.provisional) {
        await _register();
      }
    } catch (e) {
      debugPrint('push: refresh failed $e');
    }
  }

  /// FCM الجديد بيبعت على Firebase Installation ID (FID) بدل الـ token.
  /// الـ FID بيتحفظ في `users/{uid}.fcmTokens` (اسم الحقل فضل زي ما هو).
  Future<void> _register() async {
    _registeredSub ??= _fcm.onRegistered.listen((fid) {
      _fid = fid;
      _save(fid);
    });
    await _fcm.register();
  }

  Future<void> _save(String fid) async {
    final uid = _ref.read(authStateProvider).value?.uid;
    if (uid == null) return;
    final ref = FirebaseFirestore.instance.doc('users/$uid');
    try {
      await FirebaseFirestore.instance.runTransaction((tx) async {
        final snap = await tx.get(ref);
        final list = List<String>.from(snap.data()?['fcmTokens'] as List? ?? const []);
        if (list.contains(fid)) return;
        // الأقدم يطلع لو وصلنا للحد
        final next = [...list, fid];
        final trimmed = next.length > maxPushTokens ? next.sublist(next.length - maxPushTokens) : next;
        tx.update(ref, {'fcmTokens': trimmed, 'updatedAt': FieldValue.serverTimestamp()});
      });
    } catch (e) {
      debugPrint('push: save failed $e');
    }
  }

  /// قبل الخروج: الجهاز ده مايستقبلش إشعارات الحساب
  Future<void> unregister() async {
    final uid = _ref.read(authStateProvider).value?.uid;
    final fid = _fid;
    if (!_supported || uid == null || fid == null) return;
    try {
      await FirebaseFirestore.instance.doc('users/$uid').update({
        'fcmTokens': FieldValue.arrayRemove([fid]),
        'updatedAt': FieldValue.serverTimestamp(),
      });
    } catch (e) {
      debugPrint('push: unregister failed $e');
    }
  }

  /// يفتح الطلب لما العميل يدوس على الإشعار، ويعرض شريط لو وصل والتطبيق مفتوح
  void listen(GoRouter router) {
    if (!_supported || _subs.isNotEmpty) return;
    void open(RemoteMessage m) {
      final d = m.data;
      if (d['type'] == 'order' && d['orderId'] is String) router.push('/orders/${d['orderId']}');
      // إشعار القرب: يفتح منيو الفرع ده على طول
      if (d['type'] == 'nearby' && d['branchId'] is String) router.push('/order/${d['branchId']}');
      if (d['type'] == 'campaign') _openCampaign(router, d);
    }

    _subs
      ..add(FirebaseMessaging.onMessageOpenedApp.listen(open))
      ..add(FirebaseMessaging.onMessage.listen((m) {
        final n = m.notification;
        if (n == null) return;
        // لو العميل فاتح شاشة الطلب نفسه، هي بتتحدّث لوحدها
        final here = router.state.uri.path;
        if (m.data['orderId'] != null && here == '/orders/${m.data['orderId']}') return;
        final messenger = rootMessengerKey.currentState;
        if (messenger == null || !messenger.mounted) return;
        messenger.showSnackBar(SnackBar(
          content: Text([n.title, n.body].whereType<String>().join('\n')),
          action: const {'order', 'nearby', 'campaign'}.contains(m.data['type'])
              ? SnackBarAction(label: AppLocalizations.of(messenger.context).view, onPressed: () => open(m))
              : null,
        ));
      }));
    _fcm.getInitialMessage().then((m) {
      if (m != null) open(m);
    });
  }
}

/// إعلان أو عرض: بيتحسب "اتفتح" في الإحصائيات، وبعدين يفتح الرابط أو كارت البراند
void _openCampaign(GoRouter router, Map<String, dynamic> d) {
  final id = d['campaignId'];
  if (id is String && id.isNotEmpty) {
    unawaited(appFunctions().httpsCallable('campaignOpened').call<Object?>({'campaignId': id}).then(
          (_) {},
          onError: (Object e) => debugPrint('push: campaignOpened failed $e'),
        ));
  }
  final link = d['link'];
  if (link is String && link.startsWith('/')) {
    router.push(link);
  } else if (link is String && link.startsWith('https://')) {
    launchUrl(Uri.parse(link), mode: LaunchMode.externalApplication);
  } else if (d['cardId'] is String) {
    router.push('/card/${d['cardId']}');
  }
}

final pushServiceProvider = Provider((ref) => PushService(ref));
