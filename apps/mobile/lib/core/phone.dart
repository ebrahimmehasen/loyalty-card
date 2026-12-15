/// أدوات أرقام الموبايل المصرية.
abstract final class EgyptPhone {
  static const countryCode = '+20';
  static final _local = RegExp(r'^1[0125]\d{8}$');

  /// يشيل أي حاجة غير الأرقام، ويشيل الـ 0 أو 20 أو 0020 من الأول.
  /// "010 1234 5678" → "1012345678"
  static String normalize(String input) {
    var d = input.replaceAll(RegExp(r'\D'), '');
    if (d.startsWith('0020')) d = d.substring(4);
    if (d.startsWith('20') && d.length == 12) d = d.substring(2);
    if (d.startsWith('0')) d = d.substring(1);
    return d;
  }

  static bool isValid(String input) => _local.hasMatch(normalize(input));

  /// "+201012345678"
  static String toE164(String input) => '$countryCode${normalize(input)}';

  /// "+20 101 234 5678" للعرض
  static String pretty(String e164) {
    final d = e164.replaceFirst(countryCode, '');
    if (d.length != 10) return e164;
    return '$countryCode ${d.substring(0, 3)} ${d.substring(3, 6)} ${d.substring(6)}';
  }
}
