import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';

import '../theme/brand_theme.dart';

/// بيحط ثيم براند على جزء من الشاشة (كارت في المحفظة مثلاً) من غير ما يغيّر باقي الثيم.
/// لازم جوه الـ Hero كمان، عشان الكارت وهو طاير يفضل بألوانه.
class BrandScope extends StatelessWidget {
  const BrandScope({super.key, required this.theme, required this.child});
  final BrandTheme theme;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    return Theme(
      data: t.copyWith(extensions: [...t.extensions.values.where((e) => e is! BrandTheme), theme]),
      child: child,
    );
  }
}

/// تاريخ بأسماء الشهور حسب اللغة وأرقام إنجليزي زي باقي التطبيق: "15 ديسمبر 2026"
String formatDay(BuildContext context, DateTime d) {
  final loc = Localizations.localeOf(context).toLanguageTag();
  return '${d.day} ${DateFormat.MMMM(loc).format(d)} ${d.year}';
}

/// "9:05 م"
String formatTime(BuildContext context, DateTime d) {
  final loc = Localizations.localeOf(context).toLanguageTag();
  final h = d.hour % 12 == 0 ? 12 : d.hour % 12;
  return '$h:${d.minute.toString().padLeft(2, '0')} ${DateFormat('a', loc).format(d)}';
}
