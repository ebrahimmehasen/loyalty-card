import 'package:material_ui/material_ui.dart';

import '../theme/app_theme.dart';
import '../theme/brand_theme.dart';

enum LcBadgeTone { primary, accent, neutral, success, danger, warning }

class LcBadge extends StatelessWidget {
  const LcBadge(this.label, {super.key, this.tone = LcBadgeTone.neutral, this.icon});

  final String label;
  final LcBadgeTone tone;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final b = context.brand;
    final p = context.palette;
    final (bg, fg) = switch (tone) {
      LcBadgeTone.primary => (b.primary, b.onPrimary),
      LcBadgeTone.accent => (b.accent, b.onAccent),
      LcBadgeTone.neutral => (p.surfaceMuted, p.text),
      LcBadgeTone.success => (p.success.withValues(alpha: 0.15), p.success),
      LcBadgeTone.danger => (p.danger.withValues(alpha: 0.15), p.danger),
      LcBadgeTone.warning => (p.warning.withValues(alpha: 0.15), p.warning),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(999)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[Icon(icon, size: 14, color: fg), const SizedBox(width: 4)],
          Text(label, style: Theme.of(context).textTheme.bodySmall?.copyWith(color: fg, fontWeight: FontWeight.w600)),
        ],
      ),
    );
  }
}
