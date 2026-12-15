
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:loyalty_card/features/order/data/order_models.dart';
import 'package:loyalty_card/features/order/data/order_repository.dart';
import 'package:loyalty_card/features/order/ui/order_tracking_screen.dart';
import 'package:loyalty_card/features/wallet/data/wallet_models.dart';
import 'package:loyalty_card/features/wallet/data/wallet_repository.dart';
import 'package:loyalty_card/l10n/gen/app_localizations.dart';
import 'package:loyalty_card/theme/app_theme.dart';
import 'package:loyalty_card/theme/brand_theme.dart';
import 'package:material_ui/material_ui.dart';

CustomerOrder order(OrderStatus status) => CustomerOrder(
      id: 'abc123xyz',
      brandId: 'bunn',
      brandName: 'كافيه البُن',
      branchId: 'b1',
      branchName: 'وسط البلد',
      items: const [OrderLine(itemId: 'latte', name: 'لاتيه', price: 55, qty: 2, note: 'من غير سكر')],
      total: 110,
      status: status,
      pointsAwarded: false,
      history: {OrderStatus.pending: DateTime(2026, 12, 15, 12)},
      notes: 'هاستلم بعد ربع ساعة',
    );

void main() {

  for (final status in OrderStatus.values) {
    testWidgets('tracking screen lays out: ${status.name}', (tester) async {
      tester.view.physicalSize = const Size(400 * 3, 820 * 3);
      tester.view.devicePixelRatio = 3;
      addTearDown(tester.view.reset);

      final brand = BrandInfo(
        id: 'bunn',
        name: 'كافيه البُن',
        rewardTitle: 'مشروب مجاني',
        stampsRequired: 10,
        theme: BrandTheme.fromMap(const {'primaryColor': '#6B4226', 'accentColor': '#E8A33D'}),
      );
      await tester.pumpWidget(ProviderScope(
        overrides: [
          orderProvider('o1').overrideWith((_) => Stream.value(order(status))),
          brandProvider('bunn').overrideWith((_) => Stream.value(brand)),
        ],
        child: MaterialApp(
          locale: const Locale('ar'),
          supportedLocales: AppLocalizations.supportedLocales,
          localizationsDelegates: [AppLocalizations.delegate, ...GlobalMaterialLocalizations.delegates],
          theme: AppTheme.build(Brightness.light),
          home: const OrderTrackingScreen(orderId: 'o1'),
        ),
      ));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 600));

      expect(tester.takeException(), isNull);
      expect(find.text('لاتيه'), findsOneWidget);
      expect(find.text('من غير سكر'), findsOneWidget);
      expect(find.text('طلب #ABC123'), findsOneWidget);
      if (status != OrderStatus.cancelled) {
        expect(find.text('جاهز'), findsOneWidget);
      }
      expect(find.text('الغي الطلب'), status == OrderStatus.pending ? findsOneWidget : findsNothing);
    });
  }
}
