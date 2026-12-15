import 'package:material_ui/material_ui.dart';
import 'package:google_fonts/google_fonts.dart';

import 'brand_theme.dart';
import 'tokens.g.dart';

/// ألوان المنصة الدلالية (ثابتة لكل البراندات).
@immutable
class LcPalette extends ThemeExtension<LcPalette> {
  const LcPalette({
    required this.background,
    required this.surface,
    required this.surfaceMuted,
    required this.border,
    required this.text,
    required this.muted,
    required this.success,
    required this.danger,
    required this.warning,
    required this.info,
  });

  final Color background, surface, surfaceMuted, border, text, muted, success, danger, warning, info;

  static const light = LcPalette(
    background: LcColorsLight.background,
    surface: LcColorsLight.surface,
    surfaceMuted: LcColorsLight.surfaceMuted,
    border: LcColorsLight.border,
    text: LcColorsLight.text,
    muted: LcColorsLight.muted,
    success: LcColorsLight.success,
    danger: LcColorsLight.danger,
    warning: LcColorsLight.warning,
    info: LcColorsLight.info,
  );

  static const dark = LcPalette(
    background: LcColorsDark.background,
    surface: LcColorsDark.surface,
    surfaceMuted: LcColorsDark.surfaceMuted,
    border: LcColorsDark.border,
    text: LcColorsDark.text,
    muted: LcColorsDark.muted,
    success: LcColorsDark.success,
    danger: LcColorsDark.danger,
    warning: LcColorsDark.warning,
    info: LcColorsDark.info,
  );

  @override
  LcPalette copyWith() => this;

  @override
  LcPalette lerp(ThemeExtension<LcPalette>? other, double t) {
    if (other is! LcPalette) return this;
    Color l(Color a, Color b) => Color.lerp(a, b, t)!;
    return LcPalette(
      background: l(background, other.background),
      surface: l(surface, other.surface),
      surfaceMuted: l(surfaceMuted, other.surfaceMuted),
      border: l(border, other.border),
      text: l(text, other.text),
      muted: l(muted, other.muted),
      success: l(success, other.success),
      danger: l(danger, other.danger),
      warning: l(warning, other.warning),
      info: l(info, other.info),
    );
  }
}

extension LcPaletteContext on BuildContext {
  LcPalette get palette => Theme.of(this).extension<LcPalette>()!;
}

abstract final class AppTheme {
  /// يبني ThemeData كامل. لو اتبعت [brand] الألوان الأساسية بتيجي منه.
  static ThemeData build(Brightness brightness, {BrandTheme? brand}) {
    final p = brightness == Brightness.dark ? LcPalette.dark : LcPalette.light;
    final b = brand ?? BrandTheme.platformDefault(brightness);

    final scheme = ColorScheme(
      brightness: brightness,
      primary: b.primary,
      onPrimary: b.onPrimary,
      secondary: b.accent,
      onSecondary: b.onAccent,
      error: p.danger,
      onError: Colors.white,
      surface: p.surface,
      onSurface: p.text,
      onSurfaceVariant: p.muted,
      surfaceContainerLowest: p.background,
      surfaceContainerLow: p.background,
      surfaceContainer: p.surface,
      surfaceContainerHigh: p.surfaceMuted,
      surfaceContainerHighest: p.surfaceMuted,
      outline: p.border,
      outlineVariant: p.border,
    );

    final baseText = brightness == Brightness.dark ? ThemeData.dark().textTheme : ThemeData.light().textTheme;
    final textTheme = GoogleFonts.ibmPlexSansArabicTextTheme(baseText)
        .copyWith(
          displaySmall: GoogleFonts.ibmPlexSansArabic(fontSize: LcFontSize.display, fontWeight: FontWeight.w700, height: 1.3),
          headlineSmall: GoogleFonts.ibmPlexSansArabic(fontSize: LcFontSize.headline, fontWeight: FontWeight.w700, height: 1.3),
          titleLarge: GoogleFonts.ibmPlexSansArabic(fontSize: LcFontSize.title, fontWeight: FontWeight.w700, height: 1.3),
          titleMedium: GoogleFonts.ibmPlexSansArabic(fontSize: LcFontSize.body, fontWeight: FontWeight.w600, height: 1.4),
          bodyLarge: GoogleFonts.ibmPlexSansArabic(fontSize: LcFontSize.body, height: 1.6),
          bodyMedium: GoogleFonts.ibmPlexSansArabic(fontSize: LcFontSize.small, height: 1.6),
          bodySmall: GoogleFonts.ibmPlexSansArabic(fontSize: LcFontSize.caption, height: 1.6),
          labelLarge: GoogleFonts.ibmPlexSansArabic(fontSize: LcFontSize.body, fontWeight: FontWeight.w600, height: 1.4),
        )
        .apply(bodyColor: p.text, displayColor: p.text);

    final roundedMd = RoundedRectangleBorder(borderRadius: BorderRadius.circular(LcRadius.md));
    const buttonSize = Size.fromHeight(52);
    const buttonPadding = EdgeInsets.symmetric(horizontal: LcSpacing.xl);

    return ThemeData(
      useMaterial3: true,
      brightness: brightness,
      colorScheme: scheme,
      scaffoldBackgroundColor: p.background,
      textTheme: textTheme,
      extensions: [b, p],
      splashFactory: InkSparkle.splashFactory,
      appBarTheme: AppBarTheme(
        backgroundColor: p.background,
        foregroundColor: p.text,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: true,
        titleTextStyle: textTheme.titleLarge,
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          minimumSize: buttonSize,
          padding: buttonPadding,
          shape: roundedMd,
          textStyle: textTheme.labelLarge,
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          minimumSize: buttonSize,
          padding: buttonPadding,
          shape: roundedMd,
          foregroundColor: p.text,
          side: BorderSide(color: p.border),
          textStyle: textTheme.labelLarge,
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          minimumSize: const Size(64, 48),
          shape: roundedMd,
          foregroundColor: p.text,
          textStyle: textTheme.labelLarge,
        ),
      ),
      floatingActionButtonTheme: FloatingActionButtonThemeData(
        backgroundColor: b.primary,
        foregroundColor: b.onPrimary,
        shape: const StadiumBorder(),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: p.surface,
        contentPadding: const EdgeInsets.symmetric(horizontal: LcSpacing.lg, vertical: LcSpacing.lg),
        hintStyle: textTheme.bodyLarge?.copyWith(color: p.muted.withValues(alpha: 0.8)),
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(LcRadius.md), borderSide: BorderSide(color: p.border)),
        enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(LcRadius.md), borderSide: BorderSide(color: p.border)),
        focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(LcRadius.md), borderSide: BorderSide(color: b.primary, width: 2)),
        errorBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(LcRadius.md), borderSide: BorderSide(color: p.danger)),
        focusedErrorBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(LcRadius.md), borderSide: BorderSide(color: p.danger, width: 2)),
      ),
      cardTheme: CardThemeData(
        color: p.surface,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(LcRadius.xl),
          side: BorderSide(color: p.border),
        ),
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor: p.surface,
        contentTextStyle: textTheme.bodyLarge,
        elevation: 6,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(LcRadius.lg),
          side: BorderSide(color: p.border),
        ),
      ),
      dividerTheme: DividerThemeData(color: p.border, space: 1),
      chipTheme: ChipThemeData(
        shape: const StadiumBorder(),
        side: BorderSide(color: p.border),
        backgroundColor: p.surface,
        selectedColor: b.primary,
        labelStyle: textTheme.bodyMedium,
      ),
    );
  }
}
