import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/phone.dart';
import '../../../l10n/gen/app_localizations.dart';
import '../../../theme/app_theme.dart';
import '../../../theme/tokens.g.dart';
import '../../../ui/lc_toast.dart';
import '../auth_errors.dart';
import '../data/auth_repository.dart';
import 'auth_scaffold.dart';
import 'otp_field.dart';

/// آخر عملية إرسال كود (بتتشارك بين شاشة الرقم وشاشة الكود).
class PhoneVerificationNotifier extends Notifier<PhoneVerification?> {
  @override
  PhoneVerification? build() => null;
  void set(PhoneVerification? v) => state = v;
}

final phoneVerificationProvider =
    NotifierProvider<PhoneVerificationNotifier, PhoneVerification?>(PhoneVerificationNotifier.new);

class OtpScreen extends ConsumerStatefulWidget {
  const OtpScreen({super.key});

  @override
  ConsumerState<OtpScreen> createState() => _OtpScreenState();
}

class _OtpScreenState extends ConsumerState<OtpScreen> {
  static const _resendAfter = 60;
  final _pin = TextEditingController();
  final _focus = FocusNode();
  Timer? _timer;
  int _secondsLeft = _resendAfter;
  bool _loading = false;
  bool _resending = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _startTimer();
  }

  @override
  void dispose() {
    _timer?.cancel();
    _pin.dispose();
    _focus.dispose();
    super.dispose();
  }

  void _startTimer() {
    _timer?.cancel();
    setState(() => _secondsLeft = _resendAfter);
    _timer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (_secondsLeft <= 1) t.cancel();
      if (mounted) setState(() => _secondsLeft--);
    });
  }

  Future<void> _verify() async {
    final l = AppLocalizations.of(context);
    final v = ref.read(phoneVerificationProvider);
    if (v == null) {
      setState(() => _error = l.errSessionExpired);
      return;
    }
    if (_pin.text.length != 6) {
      setState(() => _error = l.errInvalidCode);
      return;
    }
    setState(() {
      _error = null;
      _loading = true;
    });
    try {
      await ref.read(authRepositoryProvider).verifyCode(v, _pin.text);
      // نجح: الـ Router بيوديه لإكمال البيانات أو الرئيسية
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = authErrorMessage(l, e));
      _pin.clear();
      _focus.requestFocus();
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _resend() async {
    final l = AppLocalizations.of(context);
    final v = ref.read(phoneVerificationProvider);
    if (v == null) return;
    setState(() {
      _resending = true;
      _error = null;
    });
    try {
      final next = await ref.read(authRepositoryProvider).sendCode(v.phoneE164, resendToken: v.resendToken);
      ref.read(phoneVerificationProvider.notifier).set(next);
      _startTimer();
      if (mounted) showLcToast(context, title: l.codeResent, tone: LcToastTone.success);
    } catch (e) {
      if (mounted) setState(() => _error = authErrorMessage(l, e));
    } finally {
      if (mounted) setState(() => _resending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final text = Theme.of(context).textTheme;
    final p = context.palette;
    final phone = ref.watch(phoneVerificationProvider)?.phoneE164 ?? '';

    return AuthScaffold(
      showBack: true,
      title: l.otpTitle,
      subtitle: l.otpSubtitle,
      subtitleTrailing: Directionality(
        textDirection: TextDirection.ltr,
        child: Text(EgyptPhone.pretty(phone), style: text.titleMedium),
      ),
      primaryAction: PrimaryButton(label: l.verify, loading: _loading, onPressed: _verify),
      footer: TextButton(onPressed: () => context.pop(), child: Text(l.changeNumber)),
      body: Column(
        children: [
          OtpField(
            controller: _pin,
            focusNode: _focus,
            hasError: _error != null,
            onChanged: (_) {
              if (_error != null) setState(() => _error = null);
            },
            onCompleted: (_) => _verify(),
          ),
          InlineError(_error),
          const SizedBox(height: LcSpacing.lg),
          if (_secondsLeft > 0)
            Text(l.resendIn(_secondsLeft), style: text.bodyMedium?.copyWith(color: p.muted))
          else
            TextButton.icon(
              onPressed: _resending ? null : _resend,
              icon: _resending
                  ? const SizedBox.square(dimension: 16, child: CircularProgressIndicator(strokeWidth: 2))
                  : const Icon(Icons.refresh_rounded),
              label: Text(l.resend),
            ),
        ],
      ),
    );
  }
}
