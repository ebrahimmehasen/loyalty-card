import 'package:flutter_test/flutter_test.dart';
import 'package:loyalty_card/features/wallet/data/wallet_models.dart';
import 'package:loyalty_card/l10n/gen/app_localizations.dart';
import 'package:loyalty_card/theme/app_theme.dart';
import 'package:loyalty_card/theme/brand_theme.dart';
import 'package:loyalty_card/ui/stamp_card_preview.dart';
import 'package:material_ui/material_ui.dart';

WalletEntry entry({required int stamps, required int required}) => WalletEntry(
      LoyaltyCard(id: 'b_u', brandId: 'b', stamps: stamps, totalStampsEver: stamps, rewardsRedeemed: 0, customerName: 'سارة'),
      BrandInfo(
        id: 'b',
        name: 'كافيه',
        theme: BrandTheme.fromMap(const {}),
        stampsRequired: required,
        rewardTitle: 'مشروب مجاني',
      ),
    );

void main() {
  test('wallet entry math', () {
    final e = entry(stamps: 4, required: 10);
    expect(e.remaining, 6);
    expect(e.rewardReady, isFalse);
    expect(e.shownStamps, 4);

    final full = entry(stamps: 12, required: 10); // أختام زيادة بعد ما كمّل
    expect(full.rewardReady, isTrue);
    expect(full.remaining, 0);
    expect(full.shownStamps, 10);
  });

  test('stamps per row grows with stampsRequired', () {
    expect(StampCardPreview.perRowFor(3), 5);
    expect(StampCardPreview.perRowFor(10), 5);
    expect(StampCardPreview.perRowFor(12), 7);
    expect(StampCardPreview.perRowFor(30), 10);
  });

  // الكارت لازم يفضل نظيف من غير overflow في أي عدد أختام وأي مقاس شاشة معقول
  for (final width in [320.0, 400.0]) {
    for (final req in [3, 8, 10, 12, 20, 30]) {
      testWidgets('card fits: $req stamps at ${width.toInt()}px', (tester) async {
        tester.view.physicalSize = Size(width, 800);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        await tester.pumpWidget(MaterialApp(
          locale: const Locale('ar'),
          localizationsDelegates: const [AppLocalizations.delegate, ...GlobalMaterialLocalizations.delegates],
          supportedLocales: AppLocalizations.supportedLocales,
          theme: AppTheme.build(Brightness.light),
          home: Scaffold(
            body: Padding(
              padding: const EdgeInsets.all(16),
              child: StampCardPreview(
                brandName: 'كافيه البُن بتاع وسط البلد اسمه طويل',
                customerName: 'سارة أحمد محمود',
                stamps: req ~/ 2,
                required: req,
                rewardTitle: 'مشروب مجاني بأي حجم',
              ),
            ),
          ),
        ));
        await tester.pump();
        expect(tester.takeException(), isNull);
        expect(find.text('${req ~/ 2}/$req'), findsOneWidget);
      });
    }
  }
}
