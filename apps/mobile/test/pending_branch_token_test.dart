import 'package:flutter_test/flutter_test.dart';
import 'package:loyalty_card/core/pending_branch_token.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  late PendingBranchTokenStore store;

  setUp(() {
    SharedPreferences.setMockInitialValues({});
    store = PendingBranchTokenStore();
  });

  test('save then take returns token once', () async {
    await store.save('tok123');
    expect(await store.peek(), 'tok123');
    expect(await store.take(), 'tok123');
    expect(await store.take(), isNull);
  });

  test('expired token is discarded', () async {
    final old = DateTime.now().subtract(const Duration(hours: 1)).millisecondsSinceEpoch;
    SharedPreferences.setMockInitialValues({'pendingBranchToken': 'old', 'pendingBranchTokenSavedAt': old});
    expect(await store.peek(), isNull);
  });
}
