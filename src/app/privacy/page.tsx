import { BRAND_NAME, CONTACT_EMAIL, DISCLAIMER } from "@/config";

export const metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <article className="section">
      <p className="draft">DRAFT, needs lawyer review</p>
      <h1>Privacy Policy</h1>
      <p>{DISCLAIMER}</p>
      <p>{BRAND_NAME} stores the account details you give us, the licenses you add, card files you upload, consent records, and messages we send. We use them to run reminders, the roster you agree to, and support.</p>
      <p>We do not sell your data. We do not pull driving records. An employer sees your licenses only after you agree. You can download your data and delete your account.</p>
      <p>If texts are turned on, we store your mobile number and your consent. Reply STOP to opt out. Payment companies process tips and employer fees on their own sites. We store payment status, not card numbers.</p>
      <p>Questions: {CONTACT_EMAIL}</p>
    </article>
  );
}
