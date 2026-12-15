// AUTO-GENERATED from packages/design-tokens/tokens.json — لا تعدّل يدوياً. شغّل npm run tokens
// ignore_for_file: constant_identifier_names

import 'package:material_ui/material_ui.dart';

abstract final class LcColorsLight {
  static const primary = Color(0xFF6B4226);
  static const accent = Color(0xFFE8A33D);
  static const background = Color(0xFFFAF7F2);
  static const surface = Color(0xFFFFFFFF);
  static const surfaceMuted = Color(0xFFF3EDE4);
  static const border = Color(0xFFE7DED3);
  static const text = Color(0xFF1F1A17);
  static const muted = Color(0xFF7A6F66);
  static const success = Color(0xFF2E7D5B);
  static const danger = Color(0xFFC0392B);
  static const warning = Color(0xFFB7791F);
  static const info = Color(0xFF2F6690);
}

abstract final class LcColorsDark {
  static const primary = Color(0xFFC08A5E);
  static const accent = Color(0xFFF0B45A);
  static const background = Color(0xFF14110F);
  static const surface = Color(0xFF1E1A17);
  static const surfaceMuted = Color(0xFF29231F);
  static const border = Color(0xFF3A322C);
  static const text = Color(0xFFF5EFE8);
  static const muted = Color(0xFFA89C91);
  static const success = Color(0xFF4FB386);
  static const danger = Color(0xFFE2604F);
  static const warning = Color(0xFFE0A23B);
  static const info = Color(0xFF6FA8D6);
}

abstract final class LcSpacing {
  static const double xs = 4;
  static const double sm = 8;
  static const double md = 12;
  static const double lg = 16;
  static const double xl = 24;
  static const double x2xl = 32;
  static const double x3xl = 48;
}

abstract final class LcRadius {
  static const double sm = 10;
  static const double md = 16;
  static const double lg = 20;
  static const double xl = 24;
  static const double full = 999;
}

abstract final class LcFontSize {
  static const double caption = 12;
  static const double small = 14;
  static const double body = 16;
  static const double title = 20;
  static const double headline = 24;
  static const double display = 32;
}

abstract final class LcShadows {
  static List<BoxShadow> sm(Brightness b) => [
    BoxShadow(
      offset: const Offset(0, 1),
      blurRadius: 2,
      color: (b == Brightness.dark ? const Color(0xFF000000) : Color(0xFF1F1A17))
          .withValues(alpha: b == Brightness.dark ? 0.18 : 0.06),
    ),
  ];
  static List<BoxShadow> md(Brightness b) => [
    BoxShadow(
      offset: const Offset(0, 4),
      blurRadius: 16,
      color: (b == Brightness.dark ? const Color(0xFF000000) : Color(0xFF1F1A17))
          .withValues(alpha: b == Brightness.dark ? 0.24 : 0.08),
    ),
  ];
  static List<BoxShadow> lg(Brightness b) => [
    BoxShadow(
      offset: const Offset(0, 12),
      blurRadius: 32,
      color: (b == Brightness.dark ? const Color(0xFF000000) : Color(0xFF1F1A17))
          .withValues(alpha: b == Brightness.dark ? 0.36 : 0.12),
    ),
  ];
}

abstract final class LcFont {
  static const family = 'IBM Plex Sans Arabic';
  static const fallback = 'Cairo';
}
