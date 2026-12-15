/** لوجو البراند (رابط من Storage) أو ☕ لو مفيش */
export function BrandLogo({ src }: { src?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- صورة صغيرة من Storage، next/image محتاج remotePatterns لكل bucket
  return src ? <img src={src} alt="" className="size-full object-cover" /> : <>☕</>;
}
