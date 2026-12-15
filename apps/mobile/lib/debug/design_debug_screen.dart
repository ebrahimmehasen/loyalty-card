import 'package:material_ui/material_ui.dart';

import '../theme/app_theme.dart';
import '../theme/brand_theme.dart';
import '../theme/color_utils.dart';
import '../theme/tokens.g.dart';
import '../ui/lc_badge.dart';
import '../ui/lc_toast.dart';
import '../ui/stamp_card_preview.dart';

class _Preset {
  const _Preset(this.name, this.primary, this.accent, this.icon);
  final String name;
  final String primary;
  final String accent;
  final StampIcon icon;
}

const _presets = [
  _Preset('الافتراضي', '#6B4226', '#E8A33D', StampIcon.cup),
  _Preset('كافيه نعناع', '#1F6F5C', '#F4D35E', StampIcon.star),
  _Preset('دونتس وردي', '#F7A8C4', '#7A2E4A', StampIcon.donut),
  _Preset('مطعم ليلي', '#1B2A41', '#E07A5F', StampIcon.cup),
  _Preset('ليموني', '#F2E94E', '#3D405B', StampIcon.star),
];

/// شاشة Debug بتعرض كل المكونات الأساسية بثيم البراند المختار.
class DesignDebugScreen extends StatefulWidget {
  const DesignDebugScreen({super.key, required this.themeMode, required this.onThemeModeChanged});

  final ThemeMode themeMode;
  final ValueChanged<ThemeMode> onThemeModeChanged;

  @override
  State<DesignDebugScreen> createState() => _DesignDebugScreenState();
}

class _DesignDebugScreenState extends State<DesignDebugScreen> {
  int _preset = 0;
  double _stamps = 6;
  final _phone = TextEditingController();
  String? _phoneError;

  @override
  void dispose() {
    _phone.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final p = _presets[_preset];
    final brightness = Theme.of(context).brightness;
    final brand = BrandTheme.fromColors(
      primary: ColorUtils.fromHex(p.primary),
      accent: ColorUtils.fromHex(p.accent),
      stampIcon: p.icon,
    );

    // نبني الثيم من جديد بألوان البراند المختار
    return AnimatedTheme(
      data: AppTheme.build(brightness, brand: brand),
      child: Builder(builder: (context) => _buildBody(context, brand)),
    );
  }

  Widget _buildBody(BuildContext context, BrandTheme brand) {
    final text = Theme.of(context).textTheme;
    final pal = context.palette;
    final cardContrast = ColorUtils.contrastRatio(brand.cardColor, brand.onCard);

    return Scaffold(
      appBar: AppBar(
        title: const Text('نظام التصميم'),
        actions: [
          IconButton(
            tooltip: 'الوضع الغامق',
            icon: Icon(Theme.of(context).brightness == Brightness.dark ? Icons.light_mode_rounded : Icons.dark_mode_rounded),
            onPressed: () => widget.onThemeModeChanged(
              Theme.of(context).brightness == Brightness.dark ? ThemeMode.light : ThemeMode.dark,
            ),
          ),
        ],
      ),
      floatingActionButtonLocation: FloatingActionButtonLocation.centerFloat,
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => showLcToast(context, title: 'الكارت اتعلّم ☕', description: 'فاضلك 3 على مشروب مجاني', tone: LcToastTone.success),
        icon: const Icon(Icons.qr_code_scanner_rounded),
        label: const Text('Scan'),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(LcSpacing.lg, LcSpacing.sm, LcSpacing.lg, 120),
        children: [
          _Section(
            title: 'ثيم البراند',
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    for (var i = 0; i < _presets.length; i++)
                      ChoiceChip(
                        label: Text(_presets[i].name),
                        selected: _preset == i,
                        labelStyle: TextStyle(color: _preset == i ? brand.onPrimary : pal.text),
                        avatar: CircleAvatar(backgroundColor: ColorUtils.fromHex(_presets[i].primary), radius: 8),
                        showCheckmark: false,
                        onSelected: (_) => setState(() => _preset = i),
                      ),
                  ],
                ),
                const SizedBox(height: LcSpacing.lg),
                StampCardPreview(
                  brandName: 'كافيه البُن',
                  customerName: 'أحمد محمود',
                  stamps: _stamps.round(),
                  required: 10,
                  rewardTitle: 'مشروب مجاني',
                ),
                const SizedBox(height: LcSpacing.sm),
                Slider(value: _stamps, min: 0, max: 10, divisions: 10, label: '${_stamps.round()}', onChanged: (v) => setState(() => _stamps = v)),
                Row(
                  children: [
                    Text('تباين نص الكارت', style: text.bodyMedium),
                    const Spacer(),
                    LcBadge(
                      '${cardContrast.toStringAsFixed(1)}:1 ${cardContrast >= 4.5 ? "مقروء" : "ضعيف"}',
                      tone: cardContrast >= 4.5 ? LcBadgeTone.success : LcBadgeTone.warning,
                    ),
                  ],
                ),
              ],
            ),
          ),
          _Section(
            title: 'الألوان',
            child: Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                _Swatch('Primary', brand.primary),
                _Swatch('Accent', brand.accent),
                _Swatch('Background', pal.background),
                _Swatch('Surface', pal.surface),
                _Swatch('Muted bg', pal.surfaceMuted),
                _Swatch('Text', pal.text),
                _Swatch('Muted', pal.muted),
                _Swatch('Success', pal.success),
                _Swatch('Danger', pal.danger),
                _Swatch('Warning', pal.warning),
              ],
            ),
          ),
          _Section(
            title: 'الخطوط',
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('اجمع نقطك ☕', style: text.displaySmall),
                Text('عنوان رئيسي — 24', style: text.headlineSmall),
                Text('عنوان فرعي — 20', style: text.titleLarge),
                Text('نص عادي — 16. العميل بيعمل Scan لـ QR الفرع والكارت يتعلّم عليه.', style: text.bodyLarge),
                Text('نص ثانوي — 14', style: text.bodyMedium?.copyWith(color: pal.muted)),
                Text('تعليق — 12', style: text.bodySmall?.copyWith(color: pal.muted)),
              ],
            ),
          ),
          _Section(
            title: 'الأزرار',
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                FilledButton(onPressed: () {}, child: const Text('أساسي')),
                const SizedBox(height: 8),
                FilledButton(
                  style: FilledButton.styleFrom(backgroundColor: brand.accent, foregroundColor: brand.onAccent),
                  onPressed: () {},
                  child: const Text('تمييز'),
                ),
                const SizedBox(height: 8),
                OutlinedButton(onPressed: () {}, child: const Text('ثانوي')),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(child: TextButton(onPressed: () {}, child: const Text('شفاف'))),
                    const SizedBox(width: 8),
                    Expanded(
                      child: FilledButton(
                        style: FilledButton.styleFrom(backgroundColor: pal.danger, foregroundColor: Colors.white),
                        onPressed: () {},
                        child: const Text('حذف'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                FilledButton.icon(
                  onPressed: null,
                  icon: SizedBox.square(dimension: 18, child: CircularProgressIndicator(strokeWidth: 2, color: pal.muted)),
                  label: const Text('جاري الحفظ'),
                ),
              ],
            ),
          ),
          _Section(
            title: 'الحقول',
            child: Column(
              children: [
                const TextField(decoration: InputDecoration(labelText: 'الاسم', hintText: 'اكتب اسمك')),
                const SizedBox(height: LcSpacing.md),
                Directionality(
                  textDirection: TextDirection.ltr,
                  child: TextField(
                    controller: _phone,
                    keyboardType: TextInputType.phone,
                    maxLength: 10,
                    onChanged: (v) => setState(
                      () => _phoneError = v.isEmpty || RegExp(r'^1[0125]\d{8}$').hasMatch(v) ? null : 'الرقم لازم يكون 10 أرقام ويبدأ بـ 10 أو 11 أو 12 أو 15',
                    ),
                    decoration: InputDecoration(
                      prefixText: '+20  ',
                      hintText: '10xxxxxxxx',
                      counterText: '',
                      errorText: _phoneError,
                      helperText: _phoneError == null ? 'هنبعتلك كود تأكيد في رسالة' : null,
                      errorMaxLines: 2,
                    ),
                  ),
                ),
                const SizedBox(height: LcSpacing.md),
                const TextField(decoration: InputDecoration(hintText: 'ابحث', prefixIcon: Icon(Icons.search_rounded))),
              ],
            ),
          ),
          _Section(
            title: 'الكروت',
            child: Column(
              children: [
                Row(
                  children: const [
                    Expanded(child: _KpiCard(label: 'أختام النهارده', value: '61', delta: '+18%')),
                    SizedBox(width: LcSpacing.md),
                    Expanded(child: _KpiCard(label: 'مكافآت', value: '5', delta: '−1', negative: true)),
                  ],
                ),
                const SizedBox(height: LcSpacing.md),
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(LcSpacing.xl),
                    child: Column(
                      children: [
                        CircleAvatar(radius: 28, backgroundColor: pal.surfaceMuted, child: const Text('📭', style: TextStyle(fontSize: 24))),
                        const SizedBox(height: LcSpacing.md),
                        Text('لسه مفيش كروت', style: text.titleMedium),
                        const SizedBox(height: 4),
                        Text('اعمل Scan لـ QR أي فرع عشان تبدأ تجمع نقط.', textAlign: TextAlign.center, style: text.bodyMedium?.copyWith(color: pal.muted)),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
          const _Section(
            title: 'البادجز',
            child: Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                LcBadge('×2 نقط', tone: LcBadgeTone.accent, icon: Icons.bolt_rounded),
                LcBadge('جديد', tone: LcBadgeTone.primary),
                LcBadge('شغال', tone: LcBadgeTone.success),
                LcBadge('قرّب يخلص', tone: LcBadgeTone.warning),
                LcBadge('منتهي', tone: LcBadgeTone.danger),
                LcBadge('متوقف'),
              ],
            ),
          ),
          _Section(
            title: 'التنبيهات (Toasts)',
            child: Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                OutlinedButton(
                  onPressed: () => showLcToast(context, title: 'الكارت اتعلّم ☕', description: 'فاضلك 3 على مشروب مجاني', tone: LcToastTone.success),
                  child: const Text('نجاح'),
                ),
                OutlinedButton(
                  onPressed: () => showLcToast(context, title: 'لازم تكون جوه الفرع 📍', description: 'قرّب من الفرع وجرّب تاني', tone: LcToastTone.danger),
                  child: const Text('خطأ'),
                ),
                OutlinedButton(
                  onPressed: () => showLcToast(context, title: 'طلبك بيتحضّر', description: 'هنقولك أول ما يجهز'),
                  child: const Text('معلومة'),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _Section extends StatelessWidget {
  const _Section({required this.title, required this.child});
  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: LcSpacing.xl),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(title, style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: LcSpacing.md),
            child,
          ],
        ),
      );
}

class _Swatch extends StatelessWidget {
  const _Swatch(this.name, this.color);
  final String name;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final pal = context.palette;
    return Container(
      width: 100,
      decoration: BoxDecoration(
        color: pal.surface,
        borderRadius: BorderRadius.circular(LcRadius.sm),
        border: Border.all(color: pal.border),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            height: 48,
            color: color,
            alignment: Alignment.center,
            child: Text('أب', style: TextStyle(color: readableTextOn(color), fontWeight: FontWeight.w700)),
          ),
          Padding(padding: const EdgeInsets.all(8), child: Text(name, style: Theme.of(context).textTheme.bodySmall)),
        ],
      ),
    );
  }
}

class _KpiCard extends StatelessWidget {
  const _KpiCard({required this.label, required this.value, required this.delta, this.negative = false});
  final String label, value, delta;
  final bool negative;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(LcSpacing.lg),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, style: text.bodyMedium?.copyWith(color: context.palette.muted)),
            const SizedBox(height: 8),
            Row(
              children: [
                Text(value, style: text.headlineSmall),
                const Spacer(),
                LcBadge(delta, tone: negative ? LcBadgeTone.danger : LcBadgeTone.success),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
