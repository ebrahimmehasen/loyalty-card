import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// بيحفظ qrToken الفرع لو العميل عمل Scan قبل ما يعمل Login،
/// عشان بعد الدخول نكمّل تعليم الكارت أوتوماتيك (برومبت 4).
class PendingBranchTokenStore {
  static const _key = 'pendingBranchToken';
  static const _savedAtKey = 'pendingBranchTokenSavedAt';

  /// الـ token القديم مالوش لازمة (العميل أكيد مشي من الفرع)
  static const maxAge = Duration(minutes: 30);

  Future<void> save(String token) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_key, token);
    await prefs.setInt(_savedAtKey, DateTime.now().millisecondsSinceEpoch);
  }

  /// بيرجّع الـ token لو موجود ولسه صالح، من غير ما يمسحه.
  Future<String?> peek() async {
    final prefs = await SharedPreferences.getInstance();
    final token = prefs.getString(_key);
    final savedAt = prefs.getInt(_savedAtKey);
    if (token == null || savedAt == null) return null;
    final age = DateTime.now().difference(DateTime.fromMillisecondsSinceEpoch(savedAt));
    if (age > maxAge) {
      await clear();
      return null;
    }
    return token;
  }

  /// بيرجّع الـ token ويمسحه (عشان مايتنفّذش مرتين).
  Future<String?> take() async {
    final token = await peek();
    if (token != null) await clear();
    return token;
  }

  Future<void> clear() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_key);
    await prefs.remove(_savedAtKey);
  }
}

final pendingBranchTokenStoreProvider = Provider((_) => PendingBranchTokenStore());
