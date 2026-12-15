import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_cropper/image_cropper.dart';
import 'package:image_picker/image_picker.dart';
import 'package:material_ui/material_ui.dart';

import '../../../l10n/gen/app_localizations.dart';
import '../../../theme/app_theme.dart';
import '../../../theme/brand_theme.dart';
import '../../../theme/tokens.g.dart';
import '../auth_errors.dart';
import '../data/auth_repository.dart';
import '../data/profile_repository.dart';
import 'auth_scaffold.dart';

/// أول مرة بس: الاسم (إجباري) + الصورة (اختياري) + موافقة الإشعارات.
class CompleteProfileScreen extends ConsumerStatefulWidget {
  const CompleteProfileScreen({super.key});

  @override
  ConsumerState<CompleteProfileScreen> createState() => _CompleteProfileScreenState();
}

class _CompleteProfileScreenState extends ConsumerState<CompleteProfileScreen> {
  final _name = TextEditingController();
  Uint8List? _photo;
  // الموافقة لازم تبقى اختيار العميل، فمش متعلّمة من الأول
  bool _optIn = false;
  bool _loading = false;
  String? _nameError;
  String? _error;

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  Future<void> _pickPhoto(ImageSource source) async {
    final l = AppLocalizations.of(context);
    final primary = context.brand.primary;
    final onPrimary = context.brand.onPrimary;
    final picked = await ImagePicker().pickImage(source: source, maxWidth: 1024, maxHeight: 1024, imageQuality: 90);
    if (picked == null) return;

    Uint8List bytes;
    if (kIsWeb) {
      // على الويب (للمعاينة بس) من غير Crop
      bytes = await picked.readAsBytes();
    } else {
      final cropped = await ImageCropper().cropImage(
        sourcePath: picked.path,
        aspectRatio: const CropAspectRatio(ratioX: 1, ratioY: 1),
        maxWidth: 512,
        maxHeight: 512,
        compressQuality: 85,
        uiSettings: [
          AndroidUiSettings(
            toolbarTitle: l.cropTitle,
            toolbarColor: primary,
            toolbarWidgetColor: onPrimary,
            activeControlsWidgetColor: primary,
            cropStyle: CropStyle.circle,
            lockAspectRatio: true,
            hideBottomControls: true,
          ),
          IOSUiSettings(
            title: l.cropTitle,
            doneButtonTitle: l.cropDone,
            cropStyle: CropStyle.circle,
            aspectRatioLockEnabled: true,
            resetAspectRatioEnabled: false,
          ),
        ],
      );
      if (cropped == null) return;
      bytes = await cropped.readAsBytes();
    }
    setState(() {
      _photo = bytes;
      _error = null;
    });
  }

  void _showPhotoSheet() {
    final l = AppLocalizations.of(context);
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (sheet) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(LcSpacing.lg, 0, LcSpacing.lg, LcSpacing.lg),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              _SheetTile(
                icon: Icons.photo_camera_rounded,
                label: l.camera,
                onTap: () {
                  Navigator.pop(sheet);
                  _pickPhoto(ImageSource.camera);
                },
              ),
              _SheetTile(
                icon: Icons.photo_library_rounded,
                label: l.gallery,
                onTap: () {
                  Navigator.pop(sheet);
                  _pickPhoto(ImageSource.gallery);
                },
              ),
              if (_photo != null)
                _SheetTile(
                  icon: Icons.delete_outline_rounded,
                  label: l.removePhoto,
                  danger: true,
                  onTap: () {
                    Navigator.pop(sheet);
                    setState(() => _photo = null);
                  },
                ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _submit() async {
    final l = AppLocalizations.of(context);
    final name = _name.text.trim();
    if (name.isEmpty) {
      setState(() => _nameError = l.nameRequired);
      return;
    }
    if (name.length > 60) {
      setState(() => _nameError = l.nameTooLong);
      return;
    }
    final user = ref.read(authRepositoryProvider).currentUser;
    if (user == null || user.phoneNumber == null) {
      setState(() => _error = l.errSessionExpired);
      return;
    }

    setState(() {
      _nameError = null;
      _error = null;
      _loading = true;
    });
    final repo = ref.read(profileRepositoryProvider);
    try {
      String? photoUrl;
      if (_photo != null) photoUrl = await repo.uploadAvatar(user.uid, _photo!);
      await repo.createCustomerProfile(
        uid: user.uid,
        phoneE164: user.phoneNumber!,
        name: name,
        notificationsOptIn: _optIn,
        photoUrl: photoUrl,
      );
      // الـ Router هيوديه للرئيسية لما البروفايل يظهر
    } catch (e) {
      if (mounted) setState(() => _error = e is ProfileUploadException ? l.errUpload : authErrorMessage(l, e));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    final text = Theme.of(context).textTheme;
    final p = context.palette;
    final b = context.brand;

    return AuthScaffold(
      title: l.profileTitle,
      subtitle: l.profileSubtitle,
      primaryAction: PrimaryButton(label: l.finish, loading: _loading, onPressed: _submit),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // الصورة
          Center(
            child: Semantics(
              button: true,
              label: _photo == null ? l.addPhoto : l.changePhoto,
              child: GestureDetector(
                onTap: _loading ? null : _showPhotoSheet,
                child: Stack(
                  clipBehavior: Clip.none,
                  children: [
                    Container(
                      width: 112,
                      height: 112,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: p.surfaceMuted,
                        border: Border.all(color: p.border, width: 2),
                        image: _photo == null ? null : DecorationImage(image: MemoryImage(_photo!), fit: BoxFit.cover),
                      ),
                      child: _photo == null ? Icon(Icons.person_rounded, size: 56, color: p.muted) : null,
                    ),
                    PositionedDirectional(
                      bottom: 0,
                      end: 0,
                      child: Container(
                        width: 36,
                        height: 36,
                        decoration: BoxDecoration(
                          color: b.primary,
                          shape: BoxShape.circle,
                          border: Border.all(color: p.background, width: 3),
                        ),
                        child: Icon(_photo == null ? Icons.add_a_photo_rounded : Icons.edit_rounded, size: 16, color: b.onPrimary),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(height: LcSpacing.sm),
          Center(
            child: Text(
              _photo == null ? '${l.addPhoto} · ${l.photoOptional}' : l.changePhoto,
              style: text.bodyMedium?.copyWith(color: p.muted),
            ),
          ),
          const SizedBox(height: LcSpacing.xl),

          // الاسم
          Text(l.nameLabel, style: text.titleMedium),
          const SizedBox(height: LcSpacing.sm),
          TextField(
            controller: _name,
            autofocus: true,
            textCapitalization: TextCapitalization.words,
            textInputAction: TextInputAction.done,
            autofillHints: const [AutofillHints.name],
            maxLength: 60,
            style: text.titleMedium?.copyWith(fontWeight: FontWeight.w500),
            onChanged: (_) {
              if (_nameError != null) setState(() => _nameError = null);
            },
            onSubmitted: (_) => _submit(),
            decoration: InputDecoration(hintText: l.nameHint, errorText: _nameError, counterText: ''),
          ),
          const SizedBox(height: LcSpacing.lg),

          // موافقة الإشعارات
          Material(
            color: p.surface,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(LcRadius.md),
              side: BorderSide(color: _optIn ? b.primary : p.border),
            ),
            clipBehavior: Clip.antiAlias,
            child: CheckboxListTile(
              value: _optIn,
              onChanged: (v) => setState(() => _optIn = v ?? false),
              controlAffinity: ListTileControlAffinity.leading,
              contentPadding: const EdgeInsetsDirectional.only(start: LcSpacing.sm, end: LcSpacing.lg),
              title: Text(l.notificationsOptIn, style: text.bodyMedium),
            ),
          ),
          InlineError(_error),
        ],
      ),
    );
  }
}

class _SheetTile extends StatelessWidget {
  const _SheetTile({required this.icon, required this.label, required this.onTap, this.danger = false});
  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final bool danger;

  @override
  Widget build(BuildContext context) {
    final color = danger ? context.palette.danger : context.palette.text;
    return ListTile(
      leading: Icon(icon, color: color),
      title: Text(label, style: Theme.of(context).textTheme.titleMedium?.copyWith(color: color)),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(LcRadius.md)),
      onTap: onTap,
    );
  }
}
