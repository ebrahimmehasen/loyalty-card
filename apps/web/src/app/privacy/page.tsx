import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/legal-page";
import { siteConfig } from "@/lib/config";

export const metadata: Metadata = {
  title: "سياسة الخصوصية · Loyalty Card",
  description: "إزاي تطبيق Loyalty Card بيجمع بياناتك وبيستخدمها، وإزاي تمسحها.",
};

// لو غيّرت المحتوى غيّر التاريخ. لازم الكلام هنا يفضل مطابق للي التطبيق بيعمله فعلاً
const UPDATED = "16 ديسمبر 2026";
const UPDATED_EN = "16 December 2026";

export default function PrivacyPage() {
  const { operatorName, supportEmail } = siteConfig;
  const mail = <a href={`mailto:${supportEmail}`} dir="ltr">{supportEmail}</a>;

  return (
    <LegalPage title="سياسة الخصوصية" updated={UPDATED}>
      <p>
        Loyalty Card منصة كروت ولاء للكافيهات والمطاعم، بيشغّلها <strong>{operatorName}</strong>. بتجمع أختامك من أي فرع للمحل، وتطلب من المنيو،
        وتستلم مكافآتك. الصفحة دي بتشرح إيه البيانات اللي بنجمعها، وبنستخدمها في إيه، ومين يشوفها، وإزاي تمسحها.
      </p>

      <h2>البيانات اللي بنجمعها</h2>
      <ul>
        <li>
          <strong>رقم موبايلك:</strong> عشان تسجّل دخول بكود SMS.
        </li>
        <li>
          <strong>اسمك وصورتك:</strong> الاسم إجباري والصورة اختيارية. بيظهروا للكاشير عشان يتأكد إن الكارت بتاعك.
        </li>
        <li>
          <strong>مكانك وقت الـ Scan:</strong> لما تعمل Scan لـ QR الفرع، بناخد مكانك مرة واحدة عشان نتأكد إنك جوه الفرع، وبيتحفظ مع الزيارة.
        </li>
        <li>
          <strong>مكانك في الخلفية (لو فعّلت إشعارات القرب بس):</strong> الموبايل نفسه بيعرف لما تقرب من فرع، وساعتها بس بيبعتلنا اسم الفرع ومكانك عشان
          نتأكد إنك قريب ونبعتلك إشعار. المكان ده مش بيتحفظ. تقدر تقفل الميزة في أي وقت من التطبيق أو من إعدادات الموبايل.
        </li>
        <li>
          <strong>سجل زياراتك وطلباتك:</strong> الأختام، والمكافآت اللي صرفتها، والطلبات من المنيو.
        </li>
        <li>
          <strong>معرّف الإشعارات:</strong> رقم بيطلّعه Firebase لموبايلك عشان نبعتلك إشعارات الطلبات، وإشعارات العروض لو وافقت عليها.
        </li>
      </ul>
      <p>مش بنجمع جهات الاتصال، ولا بنتتبعك بإعلانات، ولا بنبيع بياناتك لأي حد.</p>

      <h2>بنستخدمها في إيه</h2>
      <ul>
        <li>نعلّم كارتك ونحسب مكافآتك، ونتأكد إن محدش بيجمع أختام وهو مش في الفرع.</li>
        <li>نوصّل طلبك للفرع ونبلّغك لما يجهز.</li>
        <li>نبعتلك إشعار لما تقرب من فرع، أو عروض من المحلات اللي إنت مشترك فيها (لو وافقت).</li>
      </ul>

      <h2>مين يشوف بياناتك</h2>
      <ul>
        <li>
          <strong>المحل اللي عندك كارت فيه:</strong> صاحبه وموظفينه بيشوفوا اسمك وموبايلك وصورتك وسجل زياراتك وطلباتك <strong>عنده هو بس</strong>. محل تاني ما
          يشوفش حاجة عنك.
        </li>
        <li>
          <strong>Google Firebase:</strong> بيستضيف البيانات والصور ويبعت الـ SMS والإشعارات، وبيشتغل نيابة عننا وتحت شروطه للخصوصية.
        </li>
        <li>لو القانون طلب كده من جهة رسمية.</li>
      </ul>

      <h2>بنحتفظ بيها قد إيه</h2>
      <p>
        طول ما حسابك موجود. لما تمسح حسابك، بيتمسح على طول رقمك واسمك وصورتك وكروتك وأختامك. الطلبات والزيارات القديمة بتفضل عند المحل كأرقام (عشان حساباته)،
        بس من غير اسمك ولا رقمك ولا مكانك.
      </p>

      <h2>حقوقك</h2>
      <ul>
        <li>تقفل إشعارات القرب من قايمة التطبيق، وأي إشعارات من إعدادات الموبايل، في أي وقت.</li>
        <li>
          تمسح حسابك وكل بياناتك من التطبيق نفسه، أو بالطريقة اللي في صفحة <Link href="/delete-account">مسح الحساب</Link>.
        </li>
        <li>تسألنا عن بياناتك، أو تطلب نسخة منها أو تعديلها، على {mail}.</li>
      </ul>

      <h2>الأطفال</h2>
      <p>التطبيق مش موجّه للأطفال تحت 13 سنة، ومش بنجمع بيانات منهم عن قصد.</p>

      <h2>التعديلات</h2>
      <p>لو غيّرنا السياسة دي هنحدّث التاريخ اللي فوق، ولو التغيير كبير هنبلّغك في التطبيق.</p>

      <h2>تتواصل معانا</h2>
      <p>أي سؤال أو طلب عن خصوصيتك: {mail}</p>

      <hr className="my-6 border-border" />

      <section dir="ltr" lang="en" className="flex flex-col gap-4 text-start">
        <h2>Privacy Policy (English)</h2>
        <p className="text-sm text-muted">Last updated: {UPDATED_EN}</p>
        <p>
          Loyalty Card is a loyalty-card platform for cafés and restaurants, operated by <strong>{operatorName}</strong>. This summary matches the Arabic policy
          above.
        </p>
        <ul>
          <li>
            <strong>What we collect:</strong> your phone number (sign-in by SMS code), your name and an optional photo, your location once when you scan a
            branch QR code (stored with the visit to confirm you were there), your visits, rewards and in-app orders, and a notification ID for your device.
          </li>
          <li>
            <strong>Background location</strong> is used only if you turn on nearby notifications: your phone detects when you are near a branch and sends us
            that branch and your location to confirm it, so we can notify you. This location is not stored. You can turn it off at any time.
          </li>
          <li>
            <strong>Who sees it:</strong> only the business whose card you hold (its owner and staff) sees your name, phone, photo, visits and orders with
            them. Google Firebase hosts the data and sends SMS and notifications on our behalf. We do not sell your data or use advertising trackers.
          </li>
          <li>
            <strong>Retention and deletion:</strong> we keep your data while your account exists. You can delete your account from the app (menu → Delete my
            account) or as described on <Link href="/delete-account">the account deletion page</Link>. Your phone, name, photo, cards and stamps are deleted
            immediately; past orders and visits stay with the business as anonymous records without your name, phone or location.
          </li>
          <li>The app is not directed at children under 13.</li>
          <li>Contact: {mail}</li>
        </ul>
      </section>
    </LegalPage>
  );
}
