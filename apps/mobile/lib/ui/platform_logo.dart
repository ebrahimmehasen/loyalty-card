import 'package:material_ui/material_ui.dart';

import '../theme/brand_theme.dart';
import '../theme/tokens.g.dart';

/// لوجو المنصة (لحد ما يبقى فيه لوجو نهائي).
class PlatformLogo extends StatelessWidget {
  const PlatformLogo({super.key, this.size = 64});
  final double size;

  @override
  Widget build(BuildContext context) {
    final b = context.brand;
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: b.primary,
        borderRadius: BorderRadius.circular(size * 0.3),
        boxShadow: LcShadows.md(Theme.of(context).brightness),
      ),
      child: Icon(Icons.coffee_rounded, color: b.onPrimary, size: size * 0.5),
    );
  }
}
