/**
 * سكريبت صغير بيتنفّذ قبل الرسم عشان يحط كلاس .dark
 * من غير "وميض" (FOUC). القيمة: localStorage.theme = light | dark | system
 */
const script = `(function(){try{var t=localStorage.getItem('theme')||'system';var d=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);}catch(e){}})();`;

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
