import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/phone.dart';
import '../../../l10n/gen/app_localizations.dart';
import '../../../theme/app_theme.dart';
import '../../../theme/tokens.g.dart';
import '../../account/ui/delete_account.dart' show openPrivacyPolicy;
import '../auth_errors.dart';
import '../data/auth_repository.dart';
import 'auth_scaffold.dart';
import 'otp_screen.dart';

class PhoneScreen extends ConsumerStatefulWidget {
  const PhoneScreen({super.key});

  @override
  ConsumerState<PhoneScreen> createState() => _PhoneScreenState();
}

class _PhoneScreenState extends ConsumerState<PhoneScreen> {
  final _controller = TextEditingController();
  String? _error;
  bool _loading = false;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final l = AppLocalizations.of(context);
    if (!EgyptPhone.isValid(_controller.text)) {
      setState(() => _error = l.phoneInvalid);
      return;
    }
    setState(() {
      _error = null;
      _loading = true;
    });
    try {
      final v = await ref.read(authRepositoryProvider).sendCode(EgyptPhone.toE164(_controller.text));
      ref.read(phoneVerificationProvider.notifier).set(v);
      // لو أندرويد قرا الكود لوحده، الـ Router هيوديه للخطوة الجاية أوتوماتيك
      if (mounted && !v.autoVerified) context.push('/login/otp');
    } catch (e) {
      if (mounted) setState(() => _error = authErrorMessage(l, e));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final text = Theme.of(context).textTheme;
    final p = context.palette;

    return AuthScaffold(
      title: l.phoneTitle,
      subtitle: l.phoneSubtitle,
      primaryAction: PrimaryButton(label: l.sendCode, loading: _loading, onPressed: _submit),
      footer: TextButton(
        onPressed: openPrivacyPolicy,
        style: TextButton.styleFrom(foregroundColor: p.muted, textStyle: text.bodySmall),
        child: Text(
          l.termsNote,
          textAlign: TextAlign.center,
          style: const TextStyle(decoration: TextDecoration.underline),
        ),
      ),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(l.phoneLabel, style: text.titleMedium),
          const SizedBox(height: LcSpacing.sm),
          // الأرقام دايماً من الشمال لليمين حتى في الواجهة العربي
          Directionality(
            textDirection: TextDirection.ltr,
            child: TextField(
              controller: _controller,
              autofocus: true,
              keyboardType: TextInputType.phone,
              textInputAction: TextInputAction.done,
              autofillHints: const [AutofillHints.telephoneNumberNational],
              inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(11)],
              style: text.titleLarge?.copyWith(letterSpacing: 1.5, fontWeight: FontWeight.w600),
              onChanged: (_) {
                if (_error != null) setState(() => _error = null);
              },
              onSubmitted: (_) => _submit(),
              decoration: InputDecoration(
                hintText: l.phoneHint,
                errorText: null,
                enabledBorder: _error == null
                    ? null
                    : OutlineInputBorder(
                        borderRadius: BorderRadius.circular(LcRadius.md),
                        borderSide: BorderSide(color: p.danger),
                      ),
                prefixIcon: Padding(
                  padding: const EdgeInsetsDirectional.only(start: LcSpacing.lg, end: LcSpacing.sm),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Text('🇪🇬', style: TextStyle(fontSize: 22)),
                      const SizedBox(width: LcSpacing.sm),
                      Text(EgyptPhone.countryCode, style: text.titleMedium),
                      const SizedBox(width: LcSpacing.md),
                      Container(width: 1, height: 28, color: p.border),
                    ],
                  ),
                ),
              ),
            ),
          ),
          InlineError(_error),
        ],
      ),
    );
  }
}
