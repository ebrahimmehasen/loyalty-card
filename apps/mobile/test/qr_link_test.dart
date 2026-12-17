import 'package:flutter_test/flutter_test.dart';
import 'package:loyalty_card/features/stamp/data/qr_link.dart';

void main() {
  test('extracts token from branch URLs', () {
    expect(extractQrToken('https://loyalty-card-azure-nine.vercel.app/s/demo-downtown'), 'demo-downtown');
    expect(extractQrToken('https://loyalty-card-azure-nine.vercel.app/s/abc_123/'), 'abc_123');
    expect(extractQrToken('  http://localhost:3000/s/tok  '), 'tok');
  });

  test('rejects non-branch codes', () {
    expect(extractQrToken('hello'), isNull);
    expect(extractQrToken('https://example.com/'), isNull);
    expect(extractQrToken('https://example.com/x/tok'), isNull);
    expect(extractQrToken('https://example.com/s/a/b'), isNull);
    expect(extractQrToken('https://example.com/s/bad%20token'), isNull);
    expect(extractQrToken('ftp://example.com/s/tok'), isNull);
    expect(extractQrToken('WIFI:S:cafe;T:WPA;P:1234;;'), isNull);
  });
}
