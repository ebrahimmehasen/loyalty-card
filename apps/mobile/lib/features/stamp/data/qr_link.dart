/// بيطلّع qrToken من محتوى الـ QR: https://{domain}/s/{qrToken}
/// بيرجّع null لو الكود مش بتاع المنصة.
String? extractQrToken(String raw) {
  final uri = Uri.tryParse(raw.trim());
  if (uri == null || !(uri.scheme == 'https' || uri.scheme == 'http')) return null;
  final segs = uri.pathSegments.where((s) => s.isNotEmpty).toList();
  if (segs.length != 2 || segs[0] != 's') return null;
  final token = segs[1];
  return isValidQrToken(token) ? token : null;
}

bool isValidQrToken(String token) => RegExp(r'^[A-Za-z0-9_-]{1,128}$').hasMatch(token);
