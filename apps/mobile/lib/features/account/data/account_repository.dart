import 'package:cloud_functions/cloud_functions.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/firebase_init.dart';

enum DeleteAccountFailure { openOrders, network, unknown }

class DeleteAccountException implements Exception {
  const DeleteAccountException(this.reason);
  final DeleteAccountFailure reason;
}

/// مسح الحساب بيحصل في الـ Function (deleteAccount): البيانات والصور وحساب الـ Auth.
class AccountRepository {
  AccountRepository(this._functions);
  final FirebaseFunctions _functions;

  Future<void> deleteAccount() async {
    try {
      await _functions
          .httpsCallable('deleteAccount', options: HttpsCallableOptions(timeout: const Duration(seconds: 60)))
          .call<Object?>();
    } on FirebaseFunctionsException catch (e) {
      if (e.code == 'unavailable' || e.code == 'deadline-exceeded') {
        throw const DeleteAccountException(DeleteAccountFailure.network);
      }
      final d = e.details is Map ? Map<String, dynamic>.from(e.details as Map) : const <String, dynamic>{};
      if ((d['code'] ?? e.message) == 'OPEN_ORDERS') {
        throw const DeleteAccountException(DeleteAccountFailure.openOrders);
      }
      throw const DeleteAccountException(DeleteAccountFailure.unknown);
    }
  }
}

final accountRepositoryProvider = Provider((ref) => AccountRepository(appFunctions()));
