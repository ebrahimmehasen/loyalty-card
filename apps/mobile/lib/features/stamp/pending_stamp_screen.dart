import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../l10n/gen/app_localizations.dart';
import '../../theme/app_theme.dart';
import '../../theme/brand_theme.dart';
import '../../theme/tokens.g.dart';

/// 🪝 Hook لبرومبت 4: هنا هيتنادى stampCard(qrToken, lat, lng)
/// ويتعرض أنيميشن الختم أو شاشة الخطأ.
class PendingStampScreen extends StatelessWidget {
  const PendingStampScreen({super.key, required this.qrToken});
  final String qrToken;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final text = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(),
      body: Padding(
        padding: const EdgeInsets.all(LcSpacing.xl),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            CircleAvatar(
              radius: 44,
              backgroundColor: context.brand.accent,
              child: Icon(Icons.qr_code_2_rounded, size: 44, color: context.brand.onAccent),
            ),
            const SizedBox(height: LcSpacing.xl),
            Text(l.pendingStampTitle, textAlign: TextAlign.center, style: text.headlineSmall),
            const SizedBox(height: LcSpacing.sm),
            Text(l.pendingStampBody, textAlign: TextAlign.center, style: text.bodyLarge?.copyWith(color: context.palette.muted)),
            const SizedBox(height: LcSpacing.x2xl),
            FilledButton(onPressed: () => context.go('/home'), child: Text(l.backHome)),
          ],
        ),
      ),
    );
  }
}
