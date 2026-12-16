import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/env.dart';
import '../../../core/pending_branch_token.dart';
import '../../../l10n/gen/app_localizations.dart';
import '../../../theme/app_theme.dart';
import '../../../theme/tokens.g.dart';
import '../../auth/data/auth_repository.dart';
import '../../nearby/data/nearby_service.dart';
import '../data/account_repository.dart';

/// سياسة الخصوصية على الويب
Future<void> openPrivacyPolicy() => launchUrl(Env.privacyUrl, mode: LaunchMode.externalApplication);

/// تأكيد ← مسح الحساب من السيرفر ← تنضيف الموبايل وتسجيل خروج (الـ router بيرجّع لشاشة الدخول)
Future<void> confirmDeleteAccount(BuildContext context, WidgetRef ref) async {
  final l = AppLocalizations.of(context);
  final p = context.palette;
  final ok = await showDialog<bool>(
    context: context,
    builder: (c) => AlertDialog(
      icon: Icon(Icons.warning_amber_rounded, color: p.danger, size: 32),
      title: Text(l.deleteAccountTitle),
      content: Text(l.deleteAccountBody),
      actions: [
        TextButton(onPressed: () => Navigator.pop(c, false), child: Text(l.deleteAccountKeep)),
        TextButton(
          onPressed: () => Navigator.pop(c, true),
          style: TextButton.styleFrom(foregroundColor: p.danger),
          child: Text(l.deleteAccountConfirm),
        ),
      ],
    ),
  );
  if (ok != true || !context.mounted) return;

  final messenger = ScaffoldMessenger.of(context);
  final nav = Navigator.of(context, rootNavigator: true);
  showDialog<void>(
    context: context,
    barrierDismissible: false,
    builder: (_) => PopScope(
      canPop: false,
      child: AlertDialog(
        content: Row(
          children: [
            const SizedBox.square(dimension: 24, child: CircularProgressIndicator(strokeWidth: 3)),
            const SizedBox(width: LcSpacing.lg),
            Expanded(child: Text(l.deleteAccountDeleting)),
          ],
        ),
      ),
    ),
  );

  try {
    await ref.read(accountRepositoryProvider).deleteAccount();
  } on DeleteAccountException catch (e) {
    nav.pop();
    messenger.showSnackBar(
      SnackBar(
        content: Text(switch (e.reason) {
          DeleteAccountFailure.openOrders => l.deleteAccountOpenOrders,
          DeleteAccountFailure.network => l.errNetwork,
          DeleteAccountFailure.unknown => l.errUnknown,
        }),
      ),
    );
    return;
  }

  nav.pop();
  // الحساب اتمسح من السيرفر: ننضّف اللي على الموبايل (مناطق القرب وكود QR مستني) ونخرج
  await Future.wait([ref.read(nearbyServiceProvider).disable(), ref.read(pendingBranchTokenStoreProvider).clear()])
      .catchError((_) => const <void>[]);
  await ref.read(authRepositoryProvider).signOut();
  messenger.showSnackBar(SnackBar(content: Text(l.deleteAccountDone)));
}
