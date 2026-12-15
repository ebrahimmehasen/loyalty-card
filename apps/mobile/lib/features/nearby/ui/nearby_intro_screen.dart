import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:permission_handler/permission_handler.dart' show openAppSettings;

import '../../../core/push_service.dart';
import '../../../l10n/gen/app_localizations.dart';
import '../../../theme/app_theme.dart';
import '../../../theme/tokens.g.dart';
import '../../auth/data/auth_repository.dart';
import '../data/nearby_service.dart';

final _statusProvider = FutureProvider.autoDispose((ref) => ref.watch(nearbyServiceProvider).status());

/// الخطوة الأولى من طلب صلاحية "Always": شرح بسيط، وبعدها طلب السيستم.
/// لو رفض، التطبيق كله شغال عادي من غير الفيتشر.
class NearbyIntroScreen extends ConsumerStatefulWidget {
  const NearbyIntroScreen({super.key});

  @override
  ConsumerState<NearbyIntroScreen> createState() => _NearbyIntroScreenState();
}

class _NearbyIntroScreenState extends ConsumerState<NearbyIntroScreen> {
  bool _busy = false;
  EnableResult? _result;

  void _close() => context.canPop() ? context.pop() : context.go('/home');

  Future<void> _enable() async {
    setState(() => _busy = true);
    final service = ref.read(nearbyServiceProvider);
    final res = await service.enable();
    if (res == EnableResult.enabled) {
      // الموافقة هنا = موافقة على إشعارات القرب
      final uid = ref.read(authStateProvider).value?.uid;
      if (uid != null) {
        await FirebaseFirestore.instance
            .doc('users/$uid')
            .update({'notificationsOptIn': true, 'updatedAt': FieldValue.serverTimestamp()})
            .catchError((_) {});
      }
      await ref.read(pushServiceProvider).requestAndRegister();
    }
    if (!mounted) return;
    ref.invalidate(_statusProvider);
    setState(() {
      _busy = false;
      _result = res;
    });
  }

  Future<void> _notNow() async {
    await ref.read(nearbyServiceProvider).markPrompted();
    if (mounted) _close();
  }

  Future<void> _disable() async {
    setState(() => _busy = true);
    await ref.read(nearbyServiceProvider).disable();
    ref.invalidate(_statusProvider);
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final p = context.palette;
    final text = Theme.of(context).textTheme;
    final status = ref.watch(_statusProvider).value;
    final isOn = status == NearbyStatus.on || _result == EnableResult.enabled;

    final (String? note, bool settingsButton) = switch (_result) {
      EnableResult.deniedLocation => (l.nearbyDeniedLocation, false),
      EnableResult.deniedAlways => (l.nearbyDeniedAlways, true),
      EnableResult.unsupported => (l.nearbyUnsupported, false),
      _ => status == NearbyStatus.unsupported ? (l.nearbyUnsupported, false) : (null, false),
    };

    return Scaffold(
      appBar: AppBar(leading: CloseButton(onPressed: _close)),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(LcSpacing.xl, 0, LcSpacing.xl, LcSpacing.xl),
          children: [
            const SizedBox(height: LcSpacing.md),
            const Center(child: _Radar()),
            const SizedBox(height: LcSpacing.xl),
            Text(isOn ? l.nearbyOn : l.nearbyTitle, textAlign: TextAlign.center, style: text.headlineSmall?.copyWith(fontWeight: FontWeight.w800)),
            const SizedBox(height: LcSpacing.md),
            Text(isOn ? l.nearbyOnBody : l.nearbyBody, textAlign: TextAlign.center, style: text.bodyLarge?.copyWith(color: p.muted)),
            const SizedBox(height: LcSpacing.xl),
            for (final (icon, line) in [
              (Icons.today_rounded, l.nearbyPoint1),
              (Icons.storefront_rounded, l.nearbyPoint2),
              (Icons.shield_outlined, l.nearbyPoint3),
            ])
              Padding(
                padding: const EdgeInsets.only(bottom: LcSpacing.md),
                child: Row(
                  children: [
                    Container(
                      width: 40,
                      height: 40,
                      decoration: BoxDecoration(color: p.surfaceMuted, borderRadius: BorderRadius.circular(LcRadius.md)),
                      child: Icon(icon, size: 22, color: Theme.of(context).colorScheme.primary),
                    ),
                    const SizedBox(width: LcSpacing.md),
                    Expanded(child: Text(line, style: text.bodyMedium)),
                  ],
                ),
              ),
            if (note != null) ...[
              const SizedBox(height: LcSpacing.sm),
              Container(
                padding: const EdgeInsets.all(LcSpacing.md),
                decoration: BoxDecoration(color: p.warning.withValues(alpha: 0.12), borderRadius: BorderRadius.circular(LcRadius.md)),
                child: Text(note, style: text.bodyMedium),
              ),
            ],
          ],
        ),
      ),
      bottomNavigationBar: SafeArea(
        minimum: const EdgeInsets.fromLTRB(LcSpacing.xl, 0, LcSpacing.xl, LcSpacing.md),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (isOn) ...[
              FilledButton(
                onPressed: _close,
                style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(52)),
                child: Text(l.done),
              ),
              TextButton(onPressed: _busy ? null : _disable, child: Text(l.nearbyDisable)),
            ] else if (settingsButton) ...[
              FilledButton(
                onPressed: openAppSettings,
                style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(52)),
                child: Text(l.nearbyOpenSettings),
              ),
              TextButton(onPressed: _close, child: Text(l.nearbyNotNow)),
            ] else ...[
              if (status != NearbyStatus.unsupported && _result == null)
                Padding(
                  padding: const EdgeInsets.only(bottom: LcSpacing.sm),
                  child: Text(l.nearbyAlwaysHint, textAlign: TextAlign.center, style: text.bodySmall?.copyWith(color: p.muted)),
                ),
              FilledButton(
                onPressed: _busy || status == NearbyStatus.unsupported || _result != null ? null : _enable,
                style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(52)),
                child: _busy
                    ? const SizedBox.square(dimension: 22, child: CircularProgressIndicator(strokeWidth: 2.5))
                    : Text(l.nearbyEnable),
              ),
              TextButton(onPressed: _busy ? null : _notNow, child: Text(_result == null ? l.nearbyNotNow : l.done)),
            ],
          ],
        ),
      ),
    );
  }
}

/// رسمة: دبوس في النص وحلقات بتتوسّع (رادار القرب)
class _Radar extends StatefulWidget {
  const _Radar();

  @override
  State<_Radar> createState() => _RadarState();
}

class _RadarState extends State<_Radar> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 2400));

  @override
  void initState() {
    super.initState();
    final reduce = WidgetsBinding.instance.platformDispatcher.accessibilityFeatures.disableAnimations;
    if (!reduce) _c.repeat();
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final primary = Theme.of(context).colorScheme.primary;
    final p = context.palette;
    const size = 200.0;
    return SizedBox.square(
      dimension: size,
      child: AnimatedBuilder(
        animation: _c,
        builder: (_, _) => Stack(
          alignment: Alignment.center,
          children: [
            for (var i = 0; i < 3; i++)
              Builder(builder: (_) {
                final t = (_c.value + i / 3) % 1;
                return Container(
                  width: 72 + (size - 72) * t,
                  height: 72 + (size - 72) * t,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    border: Border.all(color: primary.withValues(alpha: 0.35 * (1 - t)), width: 2),
                    color: primary.withValues(alpha: 0.06 * (1 - t)),
                  ),
                );
              }),
            Container(
              width: 72,
              height: 72,
              decoration: BoxDecoration(color: primary, shape: BoxShape.circle, boxShadow: [
                BoxShadow(color: primary.withValues(alpha: 0.3), blurRadius: 16, offset: const Offset(0, 6)),
              ]),
              child: Icon(Icons.coffee_rounded, color: Theme.of(context).colorScheme.onPrimary, size: 34),
            ),
            PositionedDirectional(
              top: 38,
              end: 40,
              child: Container(
                padding: const EdgeInsets.all(6),
                decoration: BoxDecoration(color: p.surface, shape: BoxShape.circle, border: Border.all(color: p.border)),
                child: Icon(Icons.location_on_rounded, size: 20, color: p.danger),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
