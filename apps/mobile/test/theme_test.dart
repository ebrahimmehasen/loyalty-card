import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:loyalty_card/theme/brand_theme.dart';
import 'package:loyalty_card/theme/color_utils.dart';

void main() {
  group('readableTextOn', () {
    test('dark backgrounds get white text', () {
      expect(readableTextOn(const Color(0xFF6B4226)), ColorUtils.lightText);
      expect(readableTextOn(const Color(0xFF1B2A41)), ColorUtils.lightText);
      expect(readableTextOn(Colors.black), ColorUtils.lightText);
    });

    test('light backgrounds get dark text', () {
      expect(readableTextOn(const Color(0xFFE8A33D)), ColorUtils.darkText);
      expect(readableTextOn(const Color(0xFFF2E94E)), ColorUtils.darkText);
      expect(readableTextOn(Colors.white), ColorUtils.darkText);
    });

    test('contrast ratio bounds', () {
      expect(ColorUtils.contrastRatio(Colors.black, Colors.white), closeTo(21, 0.01));
      expect(ColorUtils.contrastRatio(Colors.white, Colors.white), closeTo(1, 0.01));
    });
  });

  test('BrandTheme.fromMap parses Firestore theme', () {
    final t = BrandTheme.fromMap({
      'primaryColor': '#F7A8C4',
      'accentColor': '#7A2E4A',
      'cardBackground': 'https://example.com/bg.png',
      'stampIcon': 'donut',
    });
    expect(t.stampIcon, StampIcon.donut);
    expect(t.cardImageUrl, 'https://example.com/bg.png');
    expect(t.onPrimary, ColorUtils.darkText);
    expect(t.onAccent, ColorUtils.lightText);
  });
}
