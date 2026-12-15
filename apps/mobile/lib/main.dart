import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';

import 'debug/design_debug_screen.dart';
import 'theme/app_theme.dart';

void main() {
  runApp(const LoyaltyApp());
}

class LoyaltyApp extends StatefulWidget {
  const LoyaltyApp({super.key});

  @override
  State<LoyaltyApp> createState() => _LoyaltyAppState();
}

class _LoyaltyAppState extends State<LoyaltyApp> {
  ThemeMode _mode = ThemeMode.system;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'كارت الولاء',
      debugShowCheckedModeBanner: false,
      // عربي أولاً (RTL)، والإنجليزي لغة تانية
      locale: const Locale('ar'),
      supportedLocales: const [Locale('ar'), Locale('en')],
      localizationsDelegates: GlobalMaterialLocalizations.delegates,
      theme: AppTheme.build(Brightness.light),
      darkTheme: AppTheme.build(Brightness.dark),
      themeMode: _mode,
      // مؤقتاً: شاشة نظام التصميم لحد ما نوافق عليها
      home: DesignDebugScreen(themeMode: _mode, onThemeModeChanged: (m) => setState(() => _mode = m)),
    );
  }
}
