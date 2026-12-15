import 'dart:async';
import 'dart:math' as math;

import 'package:audioplayers/audioplayers.dart';
import 'package:confetti/confetti.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:qr_flutter/qr_flutter.dart';

import '../../../l10n/gen/app_localizations.dart';
import '../../../theme/app_theme.dart';
import '../../../theme/brand_theme.dart';
import '../../../theme/tokens.g.dart';
import '../data/wallet_repository.dart';

/// QR مؤقت (دقيقتين) الكاشير بيعمله Scan من اللوحة.
/// العميل بيعرف إن المكافأة اتصرفت من الكارت نفسه (rewardsRedeemed زاد) Realtime.
class RedeemScreen extends ConsumerStatefulWidget {
  const RedeemScreen({super.key, required this.cardId});
  final String cardId;

  @override
  ConsumerState<RedeemScreen> createState() => _RedeemScreenState();
}

enum _Phase { loading, showing, expired, done, error }

class _RedeemScreenState extends ConsumerState<RedeemScreen> {
  _Phase _phase = _Phase.loading;
  RedeemCode? _code;
  RedeemCodeFailure? _failure;
  int? _redeemedAtOpen;
  Timer? _ticker;
  Duration _left = Duration.zero;
  final _confetti = ConfettiController(duration: const Duration(seconds: 2));
  final _player = AudioPlayer();

  @override
  void initState() {
    super.initState();
    _request();
  }

  @override
  void dispose() {
    _ticker?.cancel();
    _confetti.dispose();
    _player.dispose();
    super.dispose();
  }

  Future<void> _request() async {
    _ticker?.cancel();
    setState(() {
      _phase = _Phase.loading;
      _failure = null;
    });
    try {
      final code = await ref.read(walletRepositoryProvider).createRedeemCode(widget.cardId);
      if (!mounted) return;
      setState(() {
        _code = code;
        _phase = _Phase.showing;
      });
      _tick();
      _ticker = Timer.periodic(const Duration(seconds: 1), (_) => _tick());
    } on RedeemCodeException catch (e) {
      if (mounted) {
        setState(() {
          _failure = e.failure;
          _phase = _Phase.error;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _failure = RedeemCodeFailure.unknown;
          _phase = _Phase.error;
        });
      }
    }
  }

  void _tick() {
    final left = _code!.expiresAt.difference(DateTime.now());
    if (left <= Duration.zero) {
      _ticker?.cancel();
      setState(() {
        _left = Duration.zero;
        _phase = _Phase.expired;
      });
    } else {
      setState(() => _left = left);
    }
  }

  void _onRedeemed() {
    _ticker?.cancel();
    setState(() => _phase = _Phase.done);
    HapticFeedback.heavyImpact();
    _confetti.play();
    _player.play(AssetSource('sounds/reward.wav'), volume: 0.6).catchError((_) {});
  }

  @override
  Widget build(BuildContext context) {
    final entry = ref.watch(walletEntryProvider(widget.cardId)).value;

    // أول قيمة للعداد = قبل الصرف. أي زيادة بعدها = الكاشير صرف.
    ref.listen(cardProvider(widget.cardId), (_, next) {
      final redeemed = next.value?.rewardsRedeemed;
      if (redeemed == null) return;
      _redeemedAtOpen ??= redeemed;
      if (redeemed > _redeemedAtOpen! && _phase != _Phase.done) _onRedeemed();
    });
    _redeemedAtOpen ??= entry?.card.rewardsRedeemed;

    final screen = Scaffold(
      appBar: AppBar(leading: CloseButton(onPressed: () => context.pop())),
      body: SafeArea(
        child: Stack(
          children: [
            Padding(
              padding: const EdgeInsets.all(LcSpacing.xl),
              child: AnimatedSwitcher(
                duration: const Duration(milliseconds: 250),
                child: KeyedSubtree(
                  key: ValueKey(_phase),
                  child: switch (_phase) {
                    _Phase.loading => const Center(child: CircularProgressIndicator()),
                    _Phase.showing || _Phase.expired => _QrView(
                        qr: _code!.qr,
                        left: _left,
                        expired: _phase == _Phase.expired,
                        rewardTitle: entry?.brand.rewardTitle ?? '',
                        onRenew: _request,
                      ),
                    _Phase.done => _Done(rewardTitle: entry?.brand.rewardTitle ?? ''),
                    _Phase.error => _Error(failure: _failure!, onRetry: _request),
                  },
                ),
              ),
            ),
            Align(
              alignment: Alignment.topCenter,
              child: ConfettiWidget(
                confettiController: _confetti,
                blastDirection: math.pi / 2,
                blastDirectionality: BlastDirectionality.explosive,
                numberOfParticles: 28,
                gravity: 0.25,
              ),
            ),
          ],
        ),
      ),
    );

    if (entry == null) return screen;
    return Theme(data: AppTheme.build(Theme.of(context).brightness, brand: entry.brand.theme), child: screen);
  }
}

class _QrView extends StatelessWidget {
  const _QrView({required this.qr, required this.left, required this.expired, required this.rewardTitle, required this.onRenew});
  final String qr;
  final Duration left;
  final bool expired;
  final String rewardTitle;
  final VoidCallback onRenew;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final text = Theme.of(context).textTheme;
    final p = context.palette;
    final b = context.brand;
    final mmss = '${left.inMinutes}:${(left.inSeconds % 60).toString().padLeft(2, '0')}';
    final progress = (left.inMilliseconds / 120000).clamp(0.0, 1.0);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(l.redeemTitle, textAlign: TextAlign.center, style: text.headlineSmall),
        const SizedBox(height: LcSpacing.sm),
        Text(l.redeemBody(rewardTitle), textAlign: TextAlign.center, style: text.bodyLarge?.copyWith(color: p.muted)),
        const Spacer(),
        Center(
          child: Container(
            padding: const EdgeInsets.all(LcSpacing.lg),
            decoration: BoxDecoration(
              color: Colors.white, // الـ QR دايماً على أبيض عشان أي كاميرا تقراه
              borderRadius: BorderRadius.circular(LcRadius.xl),
              boxShadow: LcShadows.lg(Theme.of(context).brightness),
            ),
            child: Stack(
              alignment: Alignment.center,
              children: [
                AnimatedOpacity(
                  duration: const Duration(milliseconds: 300),
                  opacity: expired ? 0.12 : 1,
                  child: QrImageView(
                    data: qr,
                    size: 240,
                    backgroundColor: Colors.white,
                    errorCorrectionLevel: QrErrorCorrectLevel.M,
                    eyeStyle: const QrEyeStyle(eyeShape: QrEyeShape.square, color: Color(0xFF1F1A17)),
                    dataModuleStyle: const QrDataModuleStyle(dataModuleShape: QrDataModuleShape.square, color: Color(0xFF1F1A17)),
                    semanticsLabel: l.redeemTitle,
                  ),
                ),
                if (expired) Icon(Icons.timer_off_rounded, size: 64, color: p.muted),
              ],
            ),
          ),
        ),
        const SizedBox(height: LcSpacing.xl),
        if (!expired) ...[
          Text(
            l.redeemExpiresIn(mmss),
            textAlign: TextAlign.center,
            style: text.titleMedium?.copyWith(fontFeatures: const [FontFeature.tabularFigures()]),
          ),
          const SizedBox(height: LcSpacing.sm),
          ClipRRect(
            borderRadius: BorderRadius.circular(LcRadius.full),
            child: LinearProgressIndicator(
              value: progress,
              minHeight: 6,
              backgroundColor: p.surfaceMuted,
              color: progress < 0.2 ? p.danger : b.primary,
            ),
          ),
        ] else
          Text(l.redeemExpired, textAlign: TextAlign.center, style: text.titleMedium),
        const Spacer(flex: 2),
        if (expired) FilledButton(onPressed: onRenew, child: Text(l.redeemNewCode)),
      ],
    );
  }
}

class _Done extends StatelessWidget {
  const _Done({required this.rewardTitle});
  final String rewardTitle;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final text = Theme.of(context).textTheme;
    final b = context.brand;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Spacer(),
        Center(
          child: TweenAnimationBuilder<double>(
            tween: Tween(begin: 0.4, end: 1),
            duration: const Duration(milliseconds: 600),
            curve: Curves.elasticOut,
            builder: (_, s, child) => Transform.scale(scale: s, child: child),
            child: CircleAvatar(
              radius: 56,
              backgroundColor: b.accent,
              child: Icon(Icons.check_rounded, size: 64, color: b.onAccent),
            ),
          ),
        ),
        const SizedBox(height: LcSpacing.xl),
        Text(l.redeemDoneTitle, textAlign: TextAlign.center, style: text.headlineSmall),
        const SizedBox(height: LcSpacing.sm),
        Text(l.redeemDoneBody(rewardTitle), textAlign: TextAlign.center, style: text.bodyLarge?.copyWith(color: context.palette.muted)),
        const Spacer(flex: 2),
        FilledButton(onPressed: () => context.pop(), child: Text(l.done)),
      ],
    );
  }
}

class _Error extends StatelessWidget {
  const _Error({required this.failure, required this.onRetry});
  final RedeemCodeFailure failure;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final text = Theme.of(context).textTheme;
    final (title, body, retry) = switch (failure) {
      RedeemCodeFailure.notEnoughStamps => (l.redeemNotEnough, '', false),
      RedeemCodeFailure.network => (l.errNetworkTitle, l.errNetworkBody, true),
      RedeemCodeFailure.unknown => (l.errGenericTitle, l.errGenericBody, true),
    };
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Spacer(),
        Text(title, textAlign: TextAlign.center, style: text.headlineSmall),
        if (body.isNotEmpty) ...[
          const SizedBox(height: LcSpacing.sm),
          Text(body, textAlign: TextAlign.center, style: text.bodyLarge?.copyWith(color: context.palette.muted)),
        ],
        const Spacer(flex: 2),
        if (retry) FilledButton(onPressed: onRetry, child: Text(l.tryAgain)),
        if (!retry) FilledButton(onPressed: () => context.pop(), child: Text(l.done)),
      ],
    );
  }
}
