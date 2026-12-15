import 'package:flutter_test/flutter_test.dart';
import 'package:loyalty_card/core/phone.dart';

void main() {
  group('EgyptPhone', () {
    test('normalizes common input formats', () {
      expect(EgyptPhone.normalize('01012345678'), '1012345678');
      expect(EgyptPhone.normalize('010 1234 5678'), '1012345678');
      expect(EgyptPhone.normalize('+201012345678'), '1012345678');
      expect(EgyptPhone.normalize('00201012345678'), '1012345678');
      expect(EgyptPhone.normalize('1012345678'), '1012345678');
    });

    test('accepts 010/011/012/015 only', () {
      for (final p in ['01012345678', '01112345678', '01212345678', '01512345678']) {
        expect(EgyptPhone.isValid(p), isTrue, reason: p);
      }
      for (final p in ['01312345678', '0101234567', '010123456789', '0221234567', '']) {
        expect(EgyptPhone.isValid(p), isFalse, reason: p);
      }
    });

    test('formats E.164 and pretty', () {
      expect(EgyptPhone.toE164('01012345678'), '+201012345678');
      expect(EgyptPhone.pretty('+201012345678'), '+20 101 234 5678');
    });
  });
}
