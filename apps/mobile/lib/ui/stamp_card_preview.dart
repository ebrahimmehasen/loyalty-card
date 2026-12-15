import 'package:material_ui/material_ui.dart';

import '../l10n/gen/app_localizations.dart';
import '../theme/brand_theme.dart';
import '../theme/tokens.g.dart';

/// كارت الأختام بثيم البراند (اللون أو صورة الخلفية، اللوجو، أيقونة الختم) واسم العميل وصورته.
/// لو اتبعت [landing] + [landingIndex] الخانة دي بتعرض أنيميشن الختم وهو بينزل.
class StampCardPreview extends StatelessWidget {
  const StampCardPreview({
    super.key,
    required this.brandName,
    required this.customerName,
    required this.stamps,
    required this.required,
    required this.rewardTitle,
    this.customerPhotoUrl,
    this.landing,
    this.landingIndex,
  });

  final String brandName;
  final String customerName;
  final String? customerPhotoUrl;
  final int stamps;
  final int required;
  final String rewardTitle;

  /// من 0 لـ 1: الختم بينزل من فوق ويتطبع على الخانة.
  final Animation<double>? landing;
  final int? landingIndex;

  /// عدد الخانات في الصف حسب المطلوب (من 3 لـ 30)
  static int perRowFor(int required) => required <= 10 ? 5 : (required <= 21 ? 7 : 10);

  @override
  Widget build(BuildContext context) {
    final b = context.brand;
    final l = AppLocalizations.of(context);
    final text = Theme.of(context).textTheme;
    final left = (required - stamps).clamp(0, required);
    final shown = stamps.clamp(0, required);

    // Material شفاف: عشان النص يفضل سليم وهو طاير في أنيميشن Hero
    return Material(
      type: MaterialType.transparency,
      child: AspectRatio(
        aspectRatio: 1.6,
        child: Container(
          clipBehavior: Clip.antiAlias,
          decoration: BoxDecoration(
            color: b.cardColor,
            borderRadius: BorderRadius.circular(LcRadius.xl),
            boxShadow: LcShadows.lg(Theme.of(context).brightness),
            image: b.cardImageUrl == null
                ? null
                : DecorationImage(
                    image: NetworkImage(b.cardImageUrl!),
                    fit: BoxFit.cover,
                    // تعتيم خفيف عشان الكلام يفضل مقروء فوق الصورة
                    colorFilter: ColorFilter.mode(b.cardColor.withValues(alpha: 0.35), BlendMode.srcATop),
                  ),
          ),
          padding: const EdgeInsets.fromLTRB(LcSpacing.lg + 2, LcSpacing.lg, LcSpacing.lg + 2, LcSpacing.md + 2),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  _BrandLogo(size: 40),
                  const SizedBox(width: LcSpacing.md),
                  Expanded(
                    child: Text(
                      brandName,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: text.titleMedium?.copyWith(color: b.onCard, fontWeight: FontWeight.w700),
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
                    decoration: BoxDecoration(
                      color: b.onCard.withValues(alpha: 0.14),
                      borderRadius: BorderRadius.circular(LcRadius.full),
                    ),
                    child: Text(
                      '$shown/$required',
                      textDirection: TextDirection.ltr,
                      style: text.labelLarge?.copyWith(color: b.onCard, fontWeight: FontWeight.w700),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: LcSpacing.sm),
              Expanded(
                child: LayoutBuilder(builder: (context, c) {
                  final perRow = perRowFor(required);
                  final rows = (required / perRow).ceil();
                  const gap = 8.0;
                  final cell = (c.maxWidth - gap * (perRow - 1)) / perRow;
                  final byHeight = (c.maxHeight - 6.0 * (rows - 1)) / rows;
                  final dot = [cell, byHeight, 40.0].reduce((a, b) => a < b ? a : b);
                  return Center(
                    child: Wrap(
                      spacing: gap,
                      runSpacing: 6,
                      children: List.generate(required, (i) {
                        final isLanding = landing != null && i == landingIndex;
                        final filled = i < shown && !isLanding;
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
                          width: cell,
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
                    ),
                  );
                }),
              ),
              const SizedBox(height: LcSpacing.sm),
              Row(
                children: [
                  CircleAvatar(
                    radius: 13,
                    backgroundColor: b.onCard.withValues(alpha: 0.18),
                    backgroundImage: customerPhotoUrl == null ? null : NetworkImage(customerPhotoUrl!),
                    child: customerPhotoUrl == null ? Icon(Icons.person_rounded, size: 16, color: b.onCard) : null,
                  ),
                  const SizedBox(width: LcSpacing.sm),
                  Flexible(
                    child: Text(
                      customerName,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: text.bodySmall?.copyWith(color: b.onCard.withValues(alpha: 0.85)),
                    ),
                  ),
                  const SizedBox(width: LcSpacing.md),
                  Expanded(
                    flex: 2,
                    child: Text(
                      left == 0 ? l.rewardReadyOnCard(rewardTitle) : l.stampRemaining(left, rewardTitle),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      textAlign: TextAlign.end,
                      style: text.bodyMedium?.copyWith(color: b.onCard, fontWeight: FontWeight.w600),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// لوجو البراند، ولو مفيش: أيقونة الختم على دايرة بلون الـ accent
class _BrandLogo extends StatelessWidget {
  const _BrandLogo({required this.size});
  final double size;

  @override
  Widget build(BuildContext context) {
    final b = context.brand;
    return Container(
      width: size,
      height: size,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(shape: BoxShape.circle, color: b.accent),
      child: b.logoUrl == null
          ? Icon(b.stampIcon.icon, color: b.onAccent, size: size * 0.55)
          : Image.network(
              b.logoUrl!,
              fit: BoxFit.cover,
              errorBuilder: (_, _, _) => Icon(b.stampIcon.icon, color: b.onAccent, size: size * 0.55),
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
