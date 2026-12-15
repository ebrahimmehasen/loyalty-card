import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

/// أدوات الألوان والتباين (WCAG 2.1).
/// نفس المنطق موجود في الويب: apps/web/src/lib/color.ts
abstract final class ColorUtils {
  static const lightText = Color(0xFFFFFFFF);
  static const darkText = Color(0xFF1F1A17);

  /// Relative luminance حسب WCAG.
  static double luminance(Color c) {
    double ch(double v) => v <= 0.03928 ? v / 12.92 : math.pow((v + 0.055) / 1.055, 2.4).toDouble();
    return 0.2126 * ch(c.r) + 0.7152 * ch(c.g) + 0.0722 * ch(c.b);
  }

  /// نسبة التباين بين لونين (من 1 لـ 21).
  static double contrastRatio(Color a, Color b) {
    final la = luminance(a);
    final lb = luminance(b);
    final hi = math.max(la, lb);
    final lo = math.min(la, lb);
    return (hi + 0.05) / (lo + 0.05);
  }

  /// هل التباين مقبول للنص العادي (AA = 4.5)؟
  static bool isReadable(Color fg, Color bg, {double min = 4.5}) => contrastRatio(fg, bg) >= min;

  /// يحوّل "#RRGGBB" أو "#RGB" لـ Color.
  static Color fromHex(String hex) {
    var h = hex.trim().replaceFirst('#', '');
    if (h.length == 3) h = h.split('').map((c) => '$c$c').join();
    if (h.length != 6 || int.tryParse(h, radix: 16) == null) {
      throw FormatException('Invalid hex color: $hex');
    }
    return Color(int.parse('FF$h', radix: 16));
  }
}

/// يرجّع لون النص الأنسب (أبيض أو أسود) فوق خلفية معيّنة، حسب أعلى نسبة تباين.
Color readableTextOn(Color background) =>
    ColorUtils.contrastRatio(background, ColorUtils.lightText) >=
            ColorUtils.contrastRatio(background, ColorUtils.darkText)
        ? ColorUtils.lightText
        : ColorUtils.darkText;
