/** يجمع الكلاسات ويتجاهل القيم الفاضية. */
export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}
