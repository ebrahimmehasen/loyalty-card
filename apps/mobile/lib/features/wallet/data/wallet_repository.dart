import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/firebase_init.dart';
import '../../auth/data/auth_repository.dart';
import 'wallet_models.dart';

/// QR صرف المكافأة (صالح دقيقتين). المحتوى بيتعمله Scan من لوحة الفرع.
class RedeemCode {
  const RedeemCode({required this.qr, required this.expiresAt});
  final String qr;
  final DateTime expiresAt;
}

enum RedeemCodeFailure { notEnoughStamps, network, unknown }

class RedeemCodeException implements Exception {
  const RedeemCodeException(this.failure);
  final RedeemCodeFailure failure;
}

class WalletRepository {
  WalletRepository(this._db, this._functions);
  final FirebaseFirestore _db;
  final FirebaseFunctions _functions;

  /// كل كروت العميل، آخر زيارة الأول (Realtime)
  Stream<List<LoyaltyCard>> watchCards(String uid) => _db
      .collection('cards')
      .where('uid', isEqualTo: uid)
      .orderBy('lastStampAt', descending: true)
      .snapshots()
      .map((s) => s.docs.map(LoyaltyCard.fromDoc).toList());

  Stream<LoyaltyCard?> watchCard(String cardId) =>
      _db.doc('cards/$cardId').snapshots().map((d) => d.exists ? LoyaltyCard.fromDoc(d) : null);

  Stream<BrandInfo> watchBrand(String brandId) => _db.doc('brands/$brandId').snapshots().map(BrandInfo.fromDoc);

  /// سجل الزيارات في براند (آخر 50)
  Stream<List<VisitEvent>> watchHistory(String uid, String brandId) => _db
      .collection('stampEvents')
      .where('uid', isEqualTo: uid)
      .where('brandId', isEqualTo: brandId)
      .orderBy('createdAt', descending: true)
      .limit(50)
      .snapshots()
      .map((s) => s.docs.map(VisitEvent.fromDoc).toList());

  Future<RedeemCode> createRedeemCode(String cardId) async {
    try {
      final res = await _functions.httpsCallable('createRedeemCode').call<Map<String, dynamic>>({'cardId': cardId});
      final m = Map<String, dynamic>.from(res.data);
      return RedeemCode(
        qr: m['qr'] as String,
        expiresAt: DateTime.fromMillisecondsSinceEpoch((m['expiresAt'] as num).toInt()),
      );
    } on FirebaseFunctionsException catch (e) {
      final code = (e.details is Map ? (e.details as Map)['code'] : null) ?? e.message;
      if (code == 'NOT_ENOUGH_STAMPS') throw const RedeemCodeException(RedeemCodeFailure.notEnoughStamps);
      if (e.code == 'unavailable' || e.code == 'deadline-exceeded') {
        throw const RedeemCodeException(RedeemCodeFailure.network);
      }
      throw const RedeemCodeException(RedeemCodeFailure.unknown);
    }
  }
}

final walletRepositoryProvider = Provider((_) => WalletRepository(FirebaseFirestore.instance, appFunctions()));

String? _uid(Ref ref) => ref.watch(authStateProvider).value?.uid;

final myCardsProvider = StreamProvider<List<LoyaltyCard>>((ref) {
  final uid = _uid(ref);
  if (uid == null) return Stream.value(const []);
  return ref.watch(walletRepositoryProvider).watchCards(uid);
});

final brandProvider = StreamProvider.family<BrandInfo, String>(
  (ref, brandId) => ref.watch(walletRepositoryProvider).watchBrand(brandId),
);

final cardProvider = StreamProvider.family<LoyaltyCard?, String>(
  (ref, cardId) => ref.watch(walletRepositoryProvider).watchCard(cardId),
);

/// المحفظة: الكروت ومعاها البراندات. بتفضل Loading لحد ما كل البراندات توصل
/// عشان الكروت ماتترسمش لحظة من غير ألوانها.
final walletProvider = Provider<AsyncValue<List<WalletEntry>>>((ref) {
  final cards = ref.watch(myCardsProvider);
  if (cards.hasError && !cards.hasValue) return AsyncError(cards.error!, cards.stackTrace ?? StackTrace.current);
  final list = cards.value;
  if (list == null) return const AsyncLoading();

  final entries = <WalletEntry>[];
  for (final c in list) {
    final brand = ref.watch(brandProvider(c.brandId));
    final b = brand.value;
    if (b != null) {
      entries.add(WalletEntry(c, b));
    } else if (!brand.hasError) {
      return const AsyncLoading();
    } // براند مش موجود أو مش متاح: منعرضش الكارت
  }
  return AsyncData(entries);
});

/// كارت واحد + البراند بتاعه (شاشة التفاصيل). null = الكارت مش موجود.
final walletEntryProvider = Provider.family<AsyncValue<WalletEntry?>, String>((ref, cardId) {
  final card = ref.watch(cardProvider(cardId));
  if (card.hasError && !card.hasValue) return AsyncError(card.error!, card.stackTrace ?? StackTrace.current);
  if (!card.hasValue) return const AsyncLoading();
  final c = card.value;
  if (c == null) return const AsyncData(null);
  final brand = ref.watch(brandProvider(c.brandId));
  if (brand.hasError && !brand.hasValue) return AsyncError(brand.error!, brand.stackTrace ?? StackTrace.current);
  final b = brand.value;
  return b == null ? const AsyncLoading() : AsyncData(WalletEntry(c, b));
});

final historyProvider = StreamProvider.family<List<VisitEvent>, String>((ref, brandId) {
  final uid = _uid(ref);
  if (uid == null) return Stream.value(const []);
  return ref.watch(walletRepositoryProvider).watchHistory(uid, brandId);
});
