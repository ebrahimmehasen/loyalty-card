import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../../theme/app_theme.dart';
import '../../../theme/brand_theme.dart';
import '../../../theme/tokens.g.dart';

/// حقل OTP: 6 خانات مرسومة، وفوقهم TextField عادي شفاف بياخد الإدخال.
/// كده لصق الكود وقراية الـ SMS (oneTimeCode) والكيبورد كلهم بيشتغلوا طبيعي.
class OtpField extends StatefulWidget {
  const OtpField({
    super.key,
    required this.controller,
    required this.focusNode,
    this.length = 6,
    this.hasError = false,
    this.onChanged,
    this.onCompleted,
  });

  final TextEditingController controller;
  final FocusNode focusNode;
  final int length;
  final bool hasError;
  final ValueChanged<String>? onChanged;
  final ValueChanged<String>? onCompleted;

  @override
  State<OtpField> createState() => _OtpFieldState();
}

class _OtpFieldState extends State<OtpField> {
  @override
  void initState() {
    super.initState();
    widget.controller.addListener(_refresh);
    widget.focusNode.addListener(_refresh);
  }

  @override
  void dispose() {
    widget.controller.removeListener(_refresh);
    widget.focusNode.removeListener(_refresh);
    super.dispose();
  }

  void _refresh() => setState(() {});

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final b = context.brand;
    final text = Theme.of(context).textTheme;
    final value = widget.controller.text;
    final focused = widget.focusNode.hasFocus;

    return Directionality(
      textDirection: TextDirection.ltr,
      child: SizedBox(
        height: 60,
        child: Stack(
          children: [
            // الخانات
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: List.generate(widget.length, (i) {
                final filled = i < value.length;
                final isCurrent = focused && (i == value.length || (i == widget.length - 1 && value.length == widget.length));
                final borderColor = widget.hasError
                    ? p.danger
                    : isCurrent
                        ? b.primary
                        : p.border;
                return AnimatedContainer(
                  duration: const Duration(milliseconds: 120),
                  width: 50,
                  height: 60,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: filled ? p.surfaceMuted : p.surface,
                    borderRadius: BorderRadius.circular(LcRadius.md),
                    border: Border.all(color: borderColor, width: isCurrent || widget.hasError ? 2 : 1),
                  ),
                  child: Text(filled ? value[i] : '', style: text.headlineSmall),
                );
              }),
            ),
            // الإدخال الحقيقي (شفاف فوق الخانات)
            Positioned.fill(
              child: Opacity(
                opacity: 0.011,
                child: TextField(
                  controller: widget.controller,
                  focusNode: widget.focusNode,
                  autofocus: true,
                  keyboardType: TextInputType.number,
                  autofillHints: const [AutofillHints.oneTimeCode],
                  inputFormatters: [
                    FilteringTextInputFormatter.digitsOnly,
                    LengthLimitingTextInputFormatter(widget.length),
                  ],
                  showCursor: false,
                  enableInteractiveSelection: false,
                  style: const TextStyle(color: Colors.transparent, fontSize: 1),
                  decoration: const InputDecoration(
                    filled: false,
                    border: InputBorder.none,
                    enabledBorder: InputBorder.none,
                    focusedBorder: InputBorder.none,
                    counterText: '',
                    contentPadding: EdgeInsets.zero,
                  ),
                  onChanged: (v) {
                    widget.onChanged?.call(v);
                    if (v.length == widget.length) {
                      HapticFeedback.lightImpact();
                      widget.onCompleted?.call(v);
                    }
                  },
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
