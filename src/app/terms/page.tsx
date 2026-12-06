import { BRAND_NAME, CONTACT_EMAIL, DISCLAIMER } from "@/config";

export const metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <article className="section">
      <p className="draft">DRAFT, needs lawyer review</p>
      <h1>Terms of Service</h1>
      <p>{DISCLAIMER}</p>
      <p>{BRAND_NAME} reminds you about licenses you add and shows links to public lookup pages. We do not issue, renew, or guarantee any license. We do not pull driving records. We do not run exclusion screening unless that feature is explicitly turned on after a legal review.</p>
      <p>You must give true information. Employers may see a worker's license status only after that worker agrees. You can export or delete your account data.</p>
      <p>Worker accounts are free. A tip is optional. Employer plans are priced per worker each month and are paid by a payment link, an invoice, or card checkout if that mode is turned on. Card numbers are entered on the payment company's site.</p>
      <p>Email reminders can fail. You are still responsible for renewing on time with the issuing agency.</p>
      <p>Questions: {CONTACT_EMAIL}</p>
    </article>
  );
}
