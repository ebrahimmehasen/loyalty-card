import 'package:material_ui/material_ui.dart';

import '../theme/brand_theme.dart';
import '../theme/tokens.g.dart';

/// شكل مبدئي لكارت الأختام (للمعاينة في شاشة الـ Debug). الشكل النهائي في برومبت 5.
class StampCardPreview extends StatelessWidget {
  const StampCardPreview({
    super.key,
    required this.brandName,
    required this.customerName,
    required this.stamps,
    required this.required,
    required this.rewardTitle,
  });

  final String brandName;
  final String customerName;
  final int stamps;
  final int required;
  final String rewardTitle;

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
                    final filled = i < stamps;
                    return SizedBox(
                      width: size,
                      height: dot,
                      child: Center(
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 250),
                          width: dot,
                          height: dot,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: filled ? b.accent : Colors.transparent,
                            border: filled ? null : Border.all(color: b.onCard.withValues(alpha: 0.4), width: 2),
                          ),
                          child: filled ? Icon(b.stampIcon.icon, size: dot * 0.55, color: b.onAccent) : null,
                        ),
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
