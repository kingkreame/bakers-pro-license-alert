import { US_STATES } from "@/config";
import { LICENSE_TYPES } from "@/content/catalog";
import { Flash, Field, Honeypot } from "@/components/ui";
import { signup } from "@/server/actions";

export const metadata = { title: "Apply free" };

export default async function ApplyPage({ searchParams }: { searchParams: Promise<{ error?: string; sent?: string }> }) {
  const query = await searchParams;
  return (
    <section className="section">
      <h1>Apply free</h1>
      <p>Workers use this at no charge. Employers can open a roster after workers agree.</p>
      {query.sent ? <p className="flash" role="status">Thanks. If this was a real application, we have it.</p> : null}
      <Flash code={query.error} />
      <form className="panel" action={signup} data-testid="apply-form">
        <Honeypot />
        <Field label="Full name" name="name" required autoComplete="name" />
        <Field label="Email" name="email" type="email" required autoComplete="email" />
        <Field label="Phone" name="phone" type="tel" autoComplete="tel" />
        <Field label="Password" name="password" type="password" required autoComplete="new-password" />
        <Field label="Confirm password" name="confirm" type="password" required autoComplete="new-password" />
        <fieldset>
          <legend>I am</legend>
          <label className="check"><input type="radio" name="role" value="worker" defaultChecked /> <span>A worker</span></label>
          <label className="check"><input type="radio" name="role" value="employer" /> <span>An employer</span></label>
        </fieldset>
        <Field label="Company name (employers)" name="company" autoComplete="organization" />
        <label className="field">
          <span>State</span>
          <select name="state" required defaultValue="FL">
            {US_STATES.map((state) => <option key={state}>{state}</option>)}
          </select>
        </label>
        <fieldset>
          <legend>License types</legend>
          {LICENSE_TYPES.map((type) => (
            <label className="check" key={type.id}>
              <input type="checkbox" name="types" value={type.id} />
              <span>{type.name} — {type.plain}</span>
            </label>
          ))}
        </fieldset>
        <label className="check"><input type="checkbox" name="consent_reminders" required /> <span>Email me renewal reminders and license health checks. I can opt out any time.</span></label>
        <label className="check"><input type="checkbox" name="consent_verify" required /> <span>I understand status checks are links I open myself, plus notes our team records.</span></label>
        <label className="check"><input type="checkbox" name="agree" required /> <span>I agree to the draft Terms and Privacy Policy.</span></label>
        <button type="submit">Apply free</button>
      </form>
    </section>
  );
}
