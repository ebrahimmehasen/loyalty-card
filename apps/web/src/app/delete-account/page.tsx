import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/legal-page";
import { siteConfig } from "@/lib/config";

export const metadata: Metadata = {
  title: "مسح الحساب · Loyalty Card",
  description: "إزاي تمسح حسابك في Loyalty Card وكل بياناتك.",
};

/** Google Play بيطلب لينك على الويب لطلب مسح الحساب (حتى لو التطبيق مش متسطّب) */
export default function DeleteAccountPage() {
  const { supportEmail } = siteConfig;
  const subject = encodeURIComponent("طلب مسح حساب Loyalty Card");
  const body = encodeURIComponent("عايز أمسح حسابي.\nرقم الموبايل المسجّل: ");

  return (
    <LegalPage title="مسح الحساب">
      <h2>من التطبيق (الأسرع)</h2>
      <ol className="flex list-decimal flex-col gap-2 ps-5">
        <li>افتح تطبيق Loyalty Card.</li>
        <li>دوس على القايمة (⋮) فوق.</li>
        <li>
          اختار <strong>امسح حسابي</strong> وأكّد.
        </li>
      </ol>
      <p>الحساب بيتمسح على طول.</p>

      <h2>من غير التطبيق</h2>
      <p>ابعتلنا إيميل من أي عنوان، واكتب فيه رقم الموبايل المسجّل. هنتأكد إن الرقم بتاعك ونمسح الحساب خلال 30 يوم بالكتير، ونرد عليك لما يخلص.</p>
      <p>
        <a
          data-button
          href={`mailto:${supportEmail}?subject=${subject}&body=${body}`}
          className="inline-flex h-12 items-center rounded-md bg-primary px-6 font-semibold text-on-primary shadow-soft-sm hover:brightness-110"
        >
          ابعت طلب المسح
        </a>
      </p>
      <p className="text-sm text-muted">
        أو ابعت على <span dir="ltr">{supportEmail}</span>
      </p>

      <h2>إيه اللي بيتمسح</h2>
      <ul>
        <li>رقم موبايلك واسمك وصورتك.</li>
        <li>كل كروتك وأختامك، والمكافآت اللي لسه ماصرفتهاش.</li>
        <li>أكواد صرف المكافآت، وسجل إشعارات القرب، وتسجيل الدخول نفسه.</li>
      </ul>

      <h2>إيه اللي بيفضل (من غير ما يبان إنه بتاعك)</h2>
      <p>
        الطلبات والزيارات القديمة بتفضل عند المحل كأرقام عشان حساباته (عدد الطلبات والزيارات وقيمتها)، بس بيتشال منها اسمك ورقمك وصورتك ومكانك، وبتظهر
        باسم &quot;عميل محذوف&quot;.
      </p>
      <p className="rounded-md bg-warning/10 p-4 text-sm">
        لو عندك طلب لسه شغال (الفرع بيجهّزه)، استنى لما تستلمه أو الغيه الأول، وبعدين امسح الحساب. والمسح مالوش رجوع: لو رجعت تاني هتبدأ بكارت جديد.
      </p>
      <p className="text-sm text-muted">
        تفاصيل أكتر في <Link href="/privacy">سياسة الخصوصية</Link>.
      </p>

      <hr className="my-4 border-border" />
      <section dir="ltr" lang="en" className="flex flex-col gap-3 text-start text-sm">
        <h2>Delete your account (English)</h2>
        <p>
          In the app: open the menu (⋮) → <strong>Delete my account</strong> → confirm. Deletion is immediate. Without the app: email{" "}
          <a href={`mailto:${supportEmail}`}>{supportEmail}</a> with your registered phone number; we delete it within 30 days.
        </p>
        <p>
          Deleted: your phone number, name, photo, all cards, stamps and unredeemed rewards, and your sign-in. Kept anonymously: past orders and visits, without
          your name, phone, photo or location, for the business&apos;s records.
        </p>
      </section>
    </LegalPage>
  );
}
