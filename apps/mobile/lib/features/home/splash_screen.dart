import 'package:material_ui/material_ui.dart';

import '../../ui/platform_logo.dart';

class SplashScreen extends StatelessWidget {
  const SplashScreen({super.key});

  @override
  Widget build(BuildContext context) => const Scaffold(body: Center(child: PlatformLogo(size: 88)));
}
