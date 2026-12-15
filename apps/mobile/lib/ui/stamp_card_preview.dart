import 'package:material_ui/material_ui.dart';

import '../theme/brand_theme.dart';
import '../theme/tokens.g.dart';

/// كارت الأختام. لو اتبعت [landing] + [landingIndex] الخانة دي بتعرض أنيميشن الختم وهو بينزل.
/// (الشكل النهائي للمحفظة في برومبت 5)
class StampCardPreview extends StatelessWidget {
  const StampCardPreview({
    super.key,
    required this.brandName,
    required this.customerName,
    required this.stamps,
    required this.required,
    required this.rewardTitle,
    this.landing,
    this.landingIndex,
  });

  final String brandName;
  final String customerName;
  final int stamps;
  final int required;
  final String rewardTitle;

  /// من 0 لـ 1: الختم بينزل من فوق ويتطبع على الخانة.
  final Animation<double>? landing;
  final int? landingIndex;

  @override
  Widget build(BuildContext context) {
    final b = context.brand;
    final text = Theme.of(context).textTheme;
    final left = (required - stamps).clamp(0, required);
    return AspectRatio(
      aspectRatio: 1.6,
      child: Container(
        padding: const EdgeInsets.all(LcSpacing.xl - 4),
        decoration: BoxDecoration(
          color: b.cardColor,
          borderRadius: BorderRadius.circular(LcRadius.xl),
          boxShadow: LcShadows.lg(Theme.of(context).brightness),
          image: b.cardImageUrl == null
              ? null
              : DecorationImage(image: NetworkImage(b.cardImageUrl!), fit: BoxFit.cover),
        ),
        child: DefaultTextStyle.merge(
          style: TextStyle(color: b.onCard),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  CircleAvatar(
                    radius: 20,
                    backgroundColor: b.accent,
                    child: Icon(b.stampIcon.icon, color: b.onAccent),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(brandName, style: text.titleMedium?.copyWith(color: b.onCard, fontWeight: FontWeight.w700)),
                        Text(customerName, style: text.bodySmall?.copyWith(color: b.onCard.withValues(alpha: 0.8))),
                      ],
                    ),
                  ),
                  Text('$stamps/$required', style: text.bodySmall?.copyWith(color: b.onCard, fontWeight: FontWeight.w600)),
                ],
              ),
              const Spacer(),
              LayoutBuilder(builder: (context, c) {
                const perRow = 5;
                const gap = 8.0;
                final size = (c.maxWidth - gap * (perRow - 1)) / perRow;
                final dot = size.clamp(0.0, 40.0);
                return Wrap(
                  spacing: gap,
                  runSpacing: 6,
                  children: List.generate(required, (i) {
                    final isLanding = landing != null && i == landingIndex;
                    final filled = i < stamps && !isLanding;
                    final slot = AnimatedContainer(
                      duration: const Duration(milliseconds: 250),
                      width: dot,
                      height: dot,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: filled ? b.accent : Colors.transparent,
                        border: filled ? null : Border.all(color: b.onCard.withValues(alpha: 0.4), width: 2),
                      ),
                      child: filled ? Icon(b.stampIcon.icon, size: dot * 0.55, color: b.onAccent) : null,
                    );
                    return SizedBox(
                      width: size,
                      height: dot,
                      child: Center(
                        child: isLanding
                            ? Stack(
                                clipBehavior: Clip.none,
                                alignment: Alignment.center,
                                children: [slot, _LandingStamp(animation: landing!, size: dot)],
                              )
                            : slot,
                      ),
                    );
                  }),
                );
              }),
              const Spacer(),
              Text(
                left == 0 ? '🎉 المكافأة جاهزة: $rewardTitle' : 'فاضلك $left على $rewardTitle',
                style: text.bodyMedium?.copyWith(color: b.onCard, fontWeight: FontWeight.w500),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// الختم وهو نازل: كبير ومايل وشفاف ← بيتطبع على الخانة بارتداد بسيط + حلقة حبر.
class _LandingStamp extends StatelessWidget {
  const _LandingStamp({required this.animation, required this.size});
  final Animation<double> animation;
  final double size;

  @override
  Widget build(BuildContext context) {
    final b = context.brand;
    final drop = CurvedAnimation(parent: animation, curve: const Interval(0, 0.55, curve: Curves.easeInCubic));
    final settle = CurvedAnimation(parent: animation, curve: const Interval(0.55, 1, curve: Curves.elasticOut));
    final ring = CurvedAnimation(parent: animation, curve: const Interval(0.55, 1, curve: Curves.easeOut));

    return AnimatedBuilder(
      animation: animation,
      builder: (context, _) {
        final landed = animation.value >= 0.55;
        // قبل اللمس: من 3x لـ 1x. بعده: ارتداد خفيف حوالين 1x
        final scale = landed ? 1 + (1 - settle.value) * 0.18 : 3 - 2 * drop.value;
        final rotation = landed ? 0.0 : -0.5 * (1 - drop.value);
        final opacity = (drop.value * 1.6).clamp(0.0, 1.0);
        return Stack(
          clipBehavior: Clip.none,
          alignment: Alignment.center,
          children: [
            if (landed)
              Opacity(
                opacity: (1 - ring.value).clamp(0.0, 1.0),
                child: Container(
                  width: size * (1 + ring.value * 0.9),
                  height: size * (1 + ring.value * 0.9),
                  decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: b.accent, width: 3)),
                ),
              ),
            Opacity(
              opacity: opacity,
              child: Transform.rotate(
                angle: rotation,
                child: Transform.scale(
                  scale: scale,
                  child: Container(
                    width: size,
                    height: size,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: b.accent,
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black.withValues(alpha: landed ? 0.15 : 0.3),
                          blurRadius: landed ? 4 : 18,
                          offset: Offset(0, landed ? 2 : 10),
                        ),
                      ],
                    ),
                    child: Icon(b.stampIcon.icon, size: size * 0.55, color: b.onAccent),
                  ),
                ),
              ),
            ),
          ],
        );
      },
    );
  }
}
