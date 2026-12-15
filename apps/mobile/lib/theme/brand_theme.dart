import 'package:material_ui/material_ui.dart';

import 'color_utils.dart';
import 'tokens.g.dart';

enum StampIcon { cup, donut, star, custom }

extension StampIconX on StampIcon {
  IconData get icon => switch (this) {
        StampIcon.cup => Icons.coffee_rounded,
        StampIcon.donut => Icons.donut_large_rounded,
        StampIcon.star => Icons.star_rounded,
        StampIcon.custom => Icons.circle,
      };

  static StampIcon parse(String? v) =>
      StampIcon.values.firstWhere((e) => e.name == v, orElse: () => StampIcon.cup);
}

/// ثيم البراند (brands/{brandId}.theme) كـ ThemeExtension.
/// ألوان النص (on*) بتتحسب أوتوماتيك بـ readableTextOn عشان تفضل مقروءة.
@immutable
class BrandTheme extends ThemeExtension<BrandTheme> {
  const BrandTheme({
    required this.primary,
    required this.onPrimary,
    required this.accent,
    required this.onAccent,
    required this.cardColor,
    required this.onCard,
    required this.stampIcon,
    this.cardImageUrl,
    this.logoUrl,
  });

  final Color primary;
  final Color onPrimary;
  final Color accent;
  final Color onAccent;
  final Color cardColor;
  final Color onCard;
  final StampIcon stampIcon;
  final String? cardImageUrl;
  final String? logoUrl;

  /// يبني الثيم من ألوان البراند، ويحسب ألوان النص لوحده.
  factory BrandTheme.fromColors({
    required Color primary,
    required Color accent,
    Color? cardColor,
    String? cardImageUrl,
    StampIcon stampIcon = StampIcon.cup,
    String? logoUrl,
  }) {
    final card = cardColor ?? primary;
    return BrandTheme(
      primary: primary,
      onPrimary: readableTextOn(primary),
      accent: accent,
      onAccent: readableTextOn(accent),
      cardColor: card,
      onCard: readableTextOn(card),
      stampIcon: stampIcon,
      cardImageUrl: cardImageUrl,
      logoUrl: logoUrl,
    );
  }

  /// من الداتا اللي في Firestore: { primaryColor, accentColor, cardBackground, stampIcon }
  factory BrandTheme.fromMap(Map<String, dynamic> m, {String? logoUrl}) {
    final primary = ColorUtils.fromHex(m['primaryColor'] as String? ?? '#6B4226');
    final accent = ColorUtils.fromHex(m['accentColor'] as String? ?? '#E8A33D');
    final bg = m['cardBackground'] as String?;
    final bgIsColor = bg != null && bg.startsWith('#');
    return BrandTheme.fromColors(
      primary: primary,
      accent: accent,
      cardColor: bgIsColor ? ColorUtils.fromHex(bg) : primary,
      cardImageUrl: bgIsColor ? null : bg,
      stampIcon: StampIconX.parse(m['stampIcon'] as String?),
      // "" في الداتا = مفيش لوجو
      logoUrl: logoUrl == null || logoUrl.isEmpty ? null : logoUrl,
    );
  }

  /// الثيم الافتراضي للمنصة لو البراند مختارش.
  static BrandTheme platformDefault(Brightness b) => BrandTheme.fromColors(
        primary: b == Brightness.dark ? LcColorsDark.primary : LcColorsLight.primary,
        accent: b == Brightness.dark ? LcColorsDark.accent : LcColorsLight.accent,
        cardColor: LcColorsLight.primary,
      );

  @override
  BrandTheme copyWith({
    Color? primary,
    Color? accent,
    Color? cardColor,
    StampIcon? stampIcon,
    String? cardImageUrl,
    String? logoUrl,
  }) =>
      BrandTheme.fromColors(
        primary: primary ?? this.primary,
        accent: accent ?? this.accent,
        cardColor: cardColor ?? this.cardColor,
        stampIcon: stampIcon ?? this.stampIcon,
        cardImageUrl: cardImageUrl ?? this.cardImageUrl,
        logoUrl: logoUrl ?? this.logoUrl,
      );

  @override
  BrandTheme lerp(ThemeExtension<BrandTheme>? other, double t) {
    if (other is! BrandTheme) return this;
    return BrandTheme(
      primary: Color.lerp(primary, other.primary, t)!,
      onPrimary: Color.lerp(onPrimary, other.onPrimary, t)!,
      accent: Color.lerp(accent, other.accent, t)!,
      onAccent: Color.lerp(onAccent, other.onAccent, t)!,
      cardColor: Color.lerp(cardColor, other.cardColor, t)!,
      onCard: Color.lerp(onCard, other.onCard, t)!,
      stampIcon: t < 0.5 ? stampIcon : other.stampIcon,
      cardImageUrl: t < 0.5 ? cardImageUrl : other.cardImageUrl,
      logoUrl: t < 0.5 ? logoUrl : other.logoUrl,
    );
  }
}

extension BrandThemeContext on BuildContext {
  BrandTheme get brand =>
      Theme.of(this).extension<BrandTheme>() ?? BrandTheme.platformDefault(Theme.of(this).brightness);
}
