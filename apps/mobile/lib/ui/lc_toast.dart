import 'package:material_ui/material_ui.dart';

import '../theme/app_theme.dart';

enum LcToastTone { info, success, danger }

/// Toast موحّد مبني على SnackBar.
void showLcToast(BuildContext context, {required String title, String? description, LcToastTone tone = LcToastTone.info}) {
  final p = context.palette;
  final (color, icon) = switch (tone) {
    LcToastTone.info => (p.info, Icons.info_rounded),
    LcToastTone.success => (p.success, Icons.check_circle_rounded),
    LcToastTone.danger => (p.danger, Icons.error_rounded),
  };
  final text = Theme.of(context).textTheme;
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(
      SnackBar(
        duration: const Duration(seconds: 4),
        content: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, color: color),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(title, style: text.titleMedium),
                  if (description != null) Text(description, style: text.bodyMedium?.copyWith(color: p.muted)),
                ],
              ),
            ),
          ],
        ),
      ),
    );
}
