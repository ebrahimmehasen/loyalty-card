import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/pending_branch_token.dart';
import '../../l10n/gen/app_localizations.dart';
import '../../theme/app_theme.dart';
import '../../theme/tokens.g.dart';
import '../auth/data/auth_repository.dart';
import '../auth/data/profile_repository.dart';

/// الرئيسية (مؤقتة لحد المحفظة في برومبت 5).
class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({super.key});

  @override
  ConsumerState<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends ConsumerState<HomeScreen> {
  @override
  void initState() {
    super.initState();
    // لو العميل عمل Scan قبل الـ Login، كمّل تعليم الكارت على طول
    WidgetsBinding.instance.addPostFrameCallback((_) => _resumePendingStamp());
  }

  Future<void> _resumePendingStamp() async {
    final token = await ref.read(pendingBranchTokenStoreProvider).take();
    if (token != null && mounted) context.push('/stamp/${Uri.encodeComponent(token)}');
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final text = Theme.of(context).textTheme;
    final p = context.palette;
    final profile = ref.watch(currentProfileProvider).value;

    return Scaffold(
      floatingActionButtonLocation: FloatingActionButtonLocation.centerFloat,
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => context.push('/scan'),
        icon: const Icon(Icons.qr_code_scanner_rounded),
        label: Text(l.scan),
      ),
      appBar: AppBar(
        centerTitle: false,
        title: Row(
          children: [
            CircleAvatar(
              radius: 20,
              backgroundColor: p.surfaceMuted,
              backgroundImage: profile?.photoUrl == null ? null : NetworkImage(profile!.photoUrl!),
              child: profile?.photoUrl == null ? Icon(Icons.person_rounded, color: p.muted) : null,
            ),
            const SizedBox(width: LcSpacing.md),
            Expanded(child: Text(l.homeGreeting(profile?.firstName ?? ''), overflow: TextOverflow.ellipsis)),
          ],
        ),
        actions: [
          PopupMenuButton<String>(
            icon: const Icon(Icons.more_vert_rounded),
            onSelected: (v) {
              if (v == 'design') context.push('/debug/design');
              if (v == 'signout') ref.read(authRepositoryProvider).signOut();
            },
            itemBuilder: (_) => [
              if (kDebugMode) PopupMenuItem(value: 'design', child: Text(l.designSystem)),
              PopupMenuItem(value: 'signout', child: Text(l.signOut)),
            ],
          ),
        ],
      ),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(LcSpacing.xl),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              CircleAvatar(radius: 40, backgroundColor: p.surfaceMuted, child: const Text('🪪', style: TextStyle(fontSize: 36))),
              const SizedBox(height: LcSpacing.lg),
              Text(l.homeEmptyTitle, style: text.titleLarge),
              const SizedBox(height: LcSpacing.sm),
              Text(l.homeEmptyBody, textAlign: TextAlign.center, style: text.bodyLarge?.copyWith(color: p.muted)),
            ],
          ),
        ),
      ),
    );
  }
}
