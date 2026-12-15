import 'dart:math' as math;

import 'package:audioplayers/audioplayers.dart';
import 'package:confetti/confetti.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../l10n/gen/app_localizations.dart';
import '../../../theme/app_theme.dart';
import '../../../theme/brand_theme.dart';
import '../../../theme/tokens.g.dart';
import '../../auth/data/profile_repository.dart';
import '../../../ui/stamp_card_preview.dart';
import '../data/location_service.dart';
import '../data/stamp_repository.dart';

enum _Phase { locating, stamping, success, error }

/// بعد الـ Scan: بنجيب اللوكيشن ← نادي stampCard ← أنيميشن الختم أو شاشة خطأ.
class StampScreen extends ConsumerStatefulWidget {
  const StampScreen({super.key, required this.qrToken});
  final String qrToken;

  @override
  ConsumerState<StampScreen> createState() => _StampScreenState();
}

class _StampScreenState extends ConsumerState<StampScreen> with TickerProviderStateMixin {
  _Phase _phase = _Phase.locating;
  StampResult? _result;
  Object? _error;

  late final AnimationController _landing = AnimationController(vsync: this, duration: const Duration(milliseconds: 900));
  late final ConfettiController _confetti = ConfettiController(duration: const Duration(seconds: 2));
  final _player = AudioPlayer();
  bool _thudPlayed = false;

  @override
  void initState() {
    super.initState();
    _landing.addListener(_onLandingTick);
    _run();
  }

  @override
  void dispose() {
    _landing.dispose();
    _confetti.dispose();
    _player.dispose();
    super.dispose();
  }

  /// لحظة ما الختم يلمس الكارت: اهتزاز + صوت
  void _onLandingTick() {
    if (!_thudPlayed && _landing.value >= 0.55) {
      _thudPlayed = true;
      HapticFeedback.heavyImpact();
      _play('sounds/stamp.wav');
    }
  }

  Future<void> _play(String asset) async {
    try {
      await _player.play(AssetSource(asset), volume: 0.6);
    } catch (_) {
      // الصوت مش أساسي
    }
  }

  Future<void> _run() async {
    setState(() {
      _phase = _Phase.locating;
      _error = null;
      _thudPlayed = false;
    });
    try {
      final loc = await ref.read(locationServiceProvider).current();
      if (!mounted) return;
      setState(() => _phase = _Phase.stamping);
      final result = await ref.read(stampRepositoryProvider).stamp(qrToken: widget.qrToken, lat: loc.lat, lng: loc.lng);
      if (!mounted) return;
      setState(() {
        _result = result;
        _phase = _Phase.success;
      });
      await Future<void>.delayed(const Duration(milliseconds: 350));
      await _landing.forward(from: 0);
      if (result.rewardUnlocked && mounted) {
        _confetti.play();
        HapticFeedback.mediumImpact();
        _play('sounds/reward.wav');
      }
    } catch (e) {
      if (!mounted) return;
      HapticFeedback.vibrate();
      setState(() {
        _error = e;
        _phase = _Phase.error;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final body = switch (_phase) {
      _Phase.locating || _Phase.stamping => _Loading(phase: _phase),
      _Phase.success => _Success(result: _result!, landing: _landing, confetti: _confetti),
      _Phase.error => _ErrorView(error: _error!, onRetry: _run),
    };
    final brand = _result?.theme;
    final screen = Scaffold(
      appBar: AppBar(leading: CloseButton(onPressed: () => context.go('/home'))),
      body: SafeArea(
        child: AnimatedSwitcher(duration: const Duration(milliseconds: 250), child: KeyedSubtree(key: ValueKey(_phase), child: body)),
      ),
    );
    // شاشة النجاح بثيم البراند
    if (brand == null) return screen;
    return Theme(
      data: AppTheme.build(Theme.of(context).brightness, brand: brand),
      child: screen,
    );
  }
}

class _Loading extends StatelessWidget {
  const _Loading({required this.phase});
  final _Phase phase;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final b = context.brand;
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          SizedBox.square(
            dimension: 88,
            child: Stack(
              alignment: Alignment.center,
              children: [
                SizedBox.expand(child: CircularProgressIndicator(strokeWidth: 3, color: b.primary)),
                Icon(phase == _Phase.locating ? Icons.location_on_rounded : b.stampIcon.icon, size: 36, color: b.primary),
              ],
            ),
          ),
          const SizedBox(height: LcSpacing.xl),
          Text(
            phase == _Phase.locating ? l.stampLocating : l.stampStamping,
            style: Theme.of(context).textTheme.titleMedium,
          ),
        ],
      ),
    );
  }
}

class _Success extends ConsumerWidget {
  const _Success({required this.result, required this.landing, required this.confetti});
  final StampResult result;
  final AnimationController landing;
  final ConfettiController confetti;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final profile = ref.watch(currentProfileProvider).value;
    final l = AppLocalizations.of(context);
    final text = Theme.of(context).textTheme;
    final p = context.palette;
    final b = context.brand;
    // الكارت بيعرض لحد 10 خانات في المرة (لو الأختام أكتر من المطلوب بنعرض آخر دورة)
    final required = result.stampsRequired;
    final shown = result.stamps > required ? required : result.stamps;
    final reward = result.rewardUnlocked;

    final title = reward ? l.rewardTitle : l.stampSuccessTitle;
    final subtitle = reward
        ? l.rewardBody(result.rewardTitle, result.brandName)
        : result.isNewCard
            ? l.stampWelcome(result.brandName)
            : l.stampRemaining(result.remaining, result.rewardTitle);

    return Stack(
      children: [
        ListView(
          padding: const EdgeInsets.all(LcSpacing.xl),
          children: [
            const SizedBox(height: LcSpacing.lg),
            StampCardPreview(
              brandName: result.brandName,
              customerName: profile?.name ?? '',
              customerPhotoUrl: profile?.photoUrl,
              stamps: shown,
              required: required,
              rewardTitle: result.rewardTitle,
              landing: landing,
              landingIndex: shown - 1,
            ),
            const SizedBox(height: LcSpacing.x2xl),
            FadeTransition(
              opacity: CurvedAnimation(parent: landing, curve: const Interval(0.6, 1)),
              child: Column(
                children: [
                  Text(title, textAlign: TextAlign.center, style: text.headlineSmall),
                  const SizedBox(height: LcSpacing.sm),
                  Text(subtitle, textAlign: TextAlign.center, style: text.bodyLarge?.copyWith(color: p.muted)),
                  if (reward) ...[
                    const SizedBox(height: LcSpacing.lg),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: LcSpacing.lg, vertical: LcSpacing.md),
                      decoration: BoxDecoration(
                        color: b.accent.withValues(alpha: 0.15),
                        borderRadius: BorderRadius.circular(LcRadius.md),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(Icons.redeem_rounded, color: b.primary),
                          const SizedBox(width: LcSpacing.sm),
                          Flexible(child: Text(l.rewardHint, style: text.titleMedium)),
                        ],
                      ),
                    ),
                  ],
                  const SizedBox(height: LcSpacing.x2xl),
                  FilledButton(onPressed: () => context.go('/home'), child: Text(l.done)),
                ],
              ),
            ),
          ],
        ),
        // Confetti من فوق
        Align(
          alignment: Alignment.topCenter,
          child: ConfettiWidget(
            confettiController: confetti,
            blastDirection: math.pi / 2,
            blastDirectionality: BlastDirectionality.explosive,
            emissionFrequency: 0.06,
            numberOfParticles: 24,
            maxBlastForce: 22,
            minBlastForce: 8,
            gravity: 0.25,
            colors: [b.primary, b.accent, p.success, Colors.white, const Color(0xFFF7A8C4)],
          ),
        ),
      ],
    );
  }
}

class _ErrorView extends ConsumerWidget {
  const _ErrorView({required this.error, required this.onRetry});
  final Object error;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context);
    final text = Theme.of(context).textTheme;
    final p = context.palette;
    final location = ref.read(locationServiceProvider);

    late final IconData icon;
    late final String title;
    late final String body;
    String primaryLabel = l.tryAgain;
    VoidCallback primary = onRetry;
    var showRetry = true;

    final e = error;
    if (e is StampFailure) {
      switch (e.code) {
        case StampFailureCode.tooFar:
          icon = Icons.location_searching_rounded;
          title = l.errTooFarTitle;
          body = e.distanceMeters != null && e.branchName != null
              ? l.errTooFarBody(e.distanceMeters!, e.branchName!)
              : l.errTooFarBodyShort;
        case StampFailureCode.alreadyToday:
          icon = Icons.coffee_rounded;
          title = l.errAlreadyTodayTitle;
          body = l.errAlreadyTodayBody(e.brandName ?? '');
          showRetry = false;
        case StampFailureCode.branchInactive:
          icon = Icons.lock_clock_rounded;
          title = l.errBranchInactiveTitle;
          body = l.errBranchInactiveBody;
          showRetry = false;
        case StampFailureCode.invalidQr:
          icon = Icons.qr_code_2_rounded;
          title = l.errInvalidQrTitle;
          body = l.errInvalidQrBody;
          primaryLabel = l.scanTitle;
          primary = () => context.pushReplacement('/scan');
        case StampFailureCode.network:
          icon = Icons.wifi_off_rounded;
          title = l.errNetworkTitle;
          body = l.errNetworkBody;
        case _:
          icon = Icons.error_outline_rounded;
          title = l.errGenericTitle;
          body = l.errGenericBody;
      }
    } else if (e is LocationException) {
      switch (e.failure) {
        case LocationFailure.serviceDisabled:
          icon = Icons.location_disabled_rounded;
          title = l.errLocationOffTitle;
          body = l.errLocationOffBody;
          primaryLabel = l.openSettings;
          primary = () async {
            await location.openLocationSettings();
            onRetry();
          };
        case LocationFailure.denied:
          icon = Icons.location_off_rounded;
          title = l.errLocationDeniedTitle;
          body = l.errLocationDeniedBody;
          primaryLabel = l.allow;
        case LocationFailure.deniedForever:
          icon = Icons.location_off_rounded;
          title = l.errLocationDeniedTitle;
          body = l.errLocationDeniedBody;
          primaryLabel = l.openSettings;
          primary = () async {
            await location.openAppSettings();
            onRetry();
          };
        case LocationFailure.timeout:
          icon = Icons.gps_not_fixed_rounded;
          title = l.errLocationTimeoutTitle;
          body = l.errLocationTimeoutBody;
      }
    } else {
      icon = Icons.error_outline_rounded;
      title = l.errGenericTitle;
      body = l.errGenericBody;
    }

    return Padding(
      padding: const EdgeInsets.all(LcSpacing.xl),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Spacer(),
          Center(
            child: Container(
              width: 104,
              height: 104,
              decoration: BoxDecoration(color: p.surfaceMuted, shape: BoxShape.circle),
              child: Icon(icon, size: 48, color: context.brand.primary),
            ),
          ),
          const SizedBox(height: LcSpacing.xl),
          Text(title, textAlign: TextAlign.center, style: text.headlineSmall),
          const SizedBox(height: LcSpacing.md),
          Text(body, textAlign: TextAlign.center, style: text.bodyLarge?.copyWith(color: p.muted)),
          const Spacer(flex: 2),
          if (showRetry) ...[
            FilledButton(onPressed: primary, child: Text(primaryLabel)),
            const SizedBox(height: LcSpacing.sm),
            OutlinedButton(onPressed: () => context.go('/home'), child: Text(l.backHome)),
          ] else
            FilledButton(onPressed: () => context.go('/home'), child: Text(l.done)),
        ],
      ),
    );
  }
}
