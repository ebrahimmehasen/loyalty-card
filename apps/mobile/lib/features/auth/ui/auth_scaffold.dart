import 'package:material_ui/material_ui.dart';

import '../../../theme/app_theme.dart';
import '../../../theme/tokens.g.dart';
import '../../../ui/platform_logo.dart';

/// هيكل موحّد لشاشات الدخول: لوجو فوق، محتوى بيعمل Scroll،
/// وزرار أساسي ثابت تحت فوق الكيبورد.
class AuthScaffold extends StatelessWidget {
  const AuthScaffold({
    super.key,
    required this.title,
    required this.subtitle,
    required this.body,
    required this.primaryAction,
    this.showBack = false,
    this.footer,
    this.subtitleTrailing,
  });

  final String title;
  final String subtitle;
  final Widget body;
  final Widget primaryAction;
  final bool showBack;
  final Widget? footer;
  final Widget? subtitleTrailing;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Scaffold(
      resizeToAvoidBottomInset: true,
      appBar: showBack ? AppBar(leading: const BackButton()) : null,
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: SingleChildScrollView(
                keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
                padding: EdgeInsets.fromLTRB(LcSpacing.xl, showBack ? LcSpacing.sm : LcSpacing.x3xl, LcSpacing.xl, LcSpacing.xl),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Center(child: PlatformLogo()),
                    const SizedBox(height: LcSpacing.xl),
                    Text(title, textAlign: TextAlign.center, style: text.headlineSmall),
                    const SizedBox(height: LcSpacing.sm),
                    Text(
                      subtitle,
                      textAlign: TextAlign.center,
                      style: text.bodyLarge?.copyWith(color: context.palette.muted),
                    ),
                    if (subtitleTrailing != null) ...[
                      const SizedBox(height: LcSpacing.xs),
                      Center(child: subtitleTrailing!),
                    ],
                    const SizedBox(height: LcSpacing.x2xl),
                    body,
                  ],
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(LcSpacing.xl, LcSpacing.sm, LcSpacing.xl, LcSpacing.lg),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  primaryAction,
                  if (footer != null) ...[const SizedBox(height: LcSpacing.md), footer!],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// زرار أساسي بحالة تحميل.
class PrimaryButton extends StatelessWidget {
  const PrimaryButton({super.key, required this.label, required this.onPressed, this.loading = false});
  final String label;
  final VoidCallback? onPressed;
  final bool loading;

  @override
  Widget build(BuildContext context) {
    return FilledButton(
      onPressed: loading ? null : onPressed,
      child: AnimatedSwitcher(
        duration: const Duration(milliseconds: 150),
        child: loading
            ? SizedBox.square(
                key: const ValueKey('loading'),
                dimension: 22,
                child: CircularProgressIndicator(strokeWidth: 2.5, color: Theme.of(context).colorScheme.onSurfaceVariant),
              )
            : Text(label, key: const ValueKey('label')),
      ),
    );
  }
}

/// رسالة خطأ واضحة تحت الحقل.
class InlineError extends StatelessWidget {
  const InlineError(this.message, {super.key});
  final String? message;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return AnimatedSize(
      duration: const Duration(milliseconds: 200),
      child: message == null
          ? const SizedBox(width: double.infinity)
          : Container(
              width: double.infinity,
              margin: const EdgeInsets.only(top: LcSpacing.md),
              padding: const EdgeInsets.symmetric(horizontal: LcSpacing.md, vertical: LcSpacing.sm + 2),
              decoration: BoxDecoration(
                color: p.danger.withValues(alpha: 0.1),
                borderRadius: BorderRadius.circular(LcRadius.sm),
              ),
              child: Row(
                children: [
                  Icon(Icons.error_outline_rounded, color: p.danger, size: 20),
                  const SizedBox(width: LcSpacing.sm),
                  Expanded(
                    child: Text(message!, style: Theme.of(context).textTheme.bodyMedium?.copyWith(color: p.danger)),
                  ),
                ],
              ),
            ),
    );
  }
}
