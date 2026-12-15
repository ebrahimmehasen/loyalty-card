import 'package:flutter/services.dart';
import 'package:geolocator/geolocator.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import '../../../l10n/gen/app_localizations.dart';
import '../../../theme/brand_theme.dart';
import '../../../theme/tokens.g.dart';
import '../../../ui/lc_toast.dart';
import '../data/qr_link.dart';

/// كاميرا الـ Scan: إطار متحرك بلون البراند + زرار فلاش.
class ScannerScreen extends StatefulWidget {
  const ScannerScreen({super.key});

  @override
  State<ScannerScreen> createState() => _ScannerScreenState();
}

class _ScannerScreenState extends State<ScannerScreen> with SingleTickerProviderStateMixin {
  final _controller = MobileScannerController(
    detectionSpeed: DetectionSpeed.noDuplicates,
    formats: const [BarcodeFormat.qrCode],
  );
  late final AnimationController _pulse = AnimationController(vsync: this, duration: const Duration(milliseconds: 1600))
    ..repeat(reverse: true);
  bool _handled = false;
  DateTime _lastInvalid = DateTime.fromMillisecondsSinceEpoch(0);

  @override
  void dispose() {
    _pulse.dispose();
    _controller.dispose();
    super.dispose();
  }

  void _onDetect(BarcodeCapture capture) {
    if (_handled) return;
    for (final code in capture.barcodes) {
      final token = code.rawValue == null ? null : extractQrToken(code.rawValue!);
      if (token != null) {
        _handled = true;
        HapticFeedback.selectionClick();
        context.pushReplacement('/stamp/${Uri.encodeComponent(token)}');
        return;
      }
    }
    // QR مش بتاعنا: تنبيه مرة كل كام ثانية بس
    if (DateTime.now().difference(_lastInvalid) > const Duration(seconds: 3)) {
      _lastInvalid = DateTime.now();
      showLcToast(context, title: AppLocalizations.of(context).scanInvalid, tone: LcToastTone.danger);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final b = context.brand;
    final frame = MediaQuery.sizeOf(context).width * 0.68;

    return Scaffold(
      backgroundColor: Colors.black,
      extendBodyBehindAppBar: true,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        foregroundColor: Colors.white,
        title: Text(l.scanTitle, style: Theme.of(context).textTheme.titleLarge?.copyWith(color: Colors.white)),
      ),
      body: Stack(
        fit: StackFit.expand,
        children: [
          MobileScanner(
            controller: _controller,
            onDetect: _onDetect,
            errorBuilder: (context, error) => _CameraError(error: error),
          ),
          // تعتيم حوالين الإطار
          IgnorePointer(
            child: ColorFiltered(
              colorFilter: ColorFilter.mode(Colors.black.withValues(alpha: 0.55), BlendMode.srcOut),
              child: Stack(
                children: [
                  Container(decoration: const BoxDecoration(color: Colors.transparent, backgroundBlendMode: BlendMode.dstOut)),
                  Center(
                    child: Container(
                      width: frame,
                      height: frame,
                      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(LcRadius.xl)),
                    ),
                  ),
                ],
              ),
            ),
          ),
          // الإطار المتحرك
          Center(
            child: AnimatedBuilder(
              animation: _pulse,
              builder: (context, _) {
                final t = Curves.easeInOut.transform(_pulse.value);
                final size = frame + 10 * t;
                return SizedBox(
                  width: size,
                  height: size,
                  child: CustomPaint(painter: _CornersPainter(color: b.accent, glow: t)),
                );
              },
            ),
          ),
          // خط بيمسح من فوق لتحت
          Center(
            child: SizedBox(
              width: frame - 32,
              height: frame - 32,
              child: AnimatedBuilder(
                animation: _pulse,
                builder: (context, _) => Align(
                  alignment: Alignment(0, -1 + 2 * _pulse.value),
                  child: Container(
                    height: 3,
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(2),
                      gradient: LinearGradient(colors: [b.accent.withValues(alpha: 0), b.accent, b.accent.withValues(alpha: 0)]),
                      boxShadow: [BoxShadow(color: b.accent.withValues(alpha: 0.6), blurRadius: 12)],
                    ),
                  ),
                ),
              ),
            ),
          ),
          // التعليمات + الفلاش
          Positioned(
            left: LcSpacing.xl,
            right: LcSpacing.xl,
            bottom: MediaQuery.paddingOf(context).bottom + LcSpacing.x2xl,
            child: Column(
              children: [
                Text(
                  l.scanHint,
                  textAlign: TextAlign.center,
                  style: Theme.of(context).textTheme.bodyLarge?.copyWith(color: Colors.white),
                ),
                const SizedBox(height: LcSpacing.xl),
                ValueListenableBuilder(
                  valueListenable: _controller,
                  builder: (context, state, _) {
                    final on = state.torchState == TorchState.on;
                    if (state.torchState == TorchState.unavailable) return const SizedBox(height: 64);
                    return Semantics(
                      button: true,
                      toggled: on,
                      label: l.flash,
                      child: Material(
                        color: on ? b.accent : Colors.white.withValues(alpha: 0.18),
                        shape: const CircleBorder(),
                        child: InkWell(
                          customBorder: const CircleBorder(),
                          onTap: _controller.toggleTorch,
                          child: SizedBox.square(
                            dimension: 64,
                            child: Icon(on ? Icons.flash_on_rounded : Icons.flash_off_rounded, color: on ? b.onAccent : Colors.white),
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _CornersPainter extends CustomPainter {
  _CornersPainter({required this.color, required this.glow});
  final Color color;
  final double glow;

  @override
  void paint(Canvas canvas, Size size) {
    const len = 36.0;
    const r = 24.0;
    final paint = Paint()
      ..color = color
      ..strokeWidth = 6
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..maskFilter = MaskFilter.blur(BlurStyle.solid, 2 + 4 * glow);
    final w = size.width, h = size.height;
    Path corner(Offset o, double sx, double sy) => Path()
      ..moveTo(o.dx, o.dy + sy * (r + len))
      ..lineTo(o.dx, o.dy + sy * r)
      ..arcToPoint(Offset(o.dx + sx * r, o.dy), radius: const Radius.circular(r), clockwise: sx * sy > 0)
      ..lineTo(o.dx + sx * (r + len), o.dy);
    canvas
      ..drawPath(corner(Offset.zero, 1, 1), paint)
      ..drawPath(corner(Offset(w, 0), -1, 1), paint)
      ..drawPath(corner(Offset(0, h), 1, -1), paint)
      ..drawPath(corner(Offset(w, h), -1, -1), paint);
  }

  @override
  bool shouldRepaint(_CornersPainter old) => old.glow != glow || old.color != color;
}

class _CameraError extends StatelessWidget {
  const _CameraError({required this.error});
  final MobileScannerException error;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final text = Theme.of(context).textTheme;
    final denied = error.errorCode == MobileScannerErrorCode.permissionDenied;
    return ColoredBox(
      color: Colors.black,
      child: Center(
        child: Padding(
          padding: const EdgeInsets.all(LcSpacing.xl),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.no_photography_rounded, color: Colors.white, size: 56),
              const SizedBox(height: LcSpacing.lg),
              Text(denied ? l.cameraDeniedTitle : l.errGenericTitle, style: text.titleLarge?.copyWith(color: Colors.white)),
              const SizedBox(height: LcSpacing.sm),
              Text(
                denied ? l.cameraDeniedBody : l.errGenericBody,
                textAlign: TextAlign.center,
                style: text.bodyLarge?.copyWith(color: Colors.white70),
              ),
              if (denied) ...[
                const SizedBox(height: LcSpacing.xl),
                FilledButton(onPressed: Geolocator.openAppSettings, child: Text(l.openSettings)),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
