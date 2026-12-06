import { redirect } from "next/navigation";
import { US_STATES } from "@/config";
import { LICENSE_TYPES } from "@/content/catalog";
import { Flash, Field } from "@/components/ui";
import { findLookup } from "@/content/catalog";
import { firstReminderDate, parseReminderDays } from "@/lib/reminders";
import { todayISO } from "@/lib/dates";
import { currentUser } from "@/server/auth";
import { saveOnboarding } from "@/server/actions";

export const metadata = { title: "Setup" };

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const query = await searchParams;
  const saved = safeJson(user.onboardingJson);
  const step = user.onboardingComplete ? 5 : user.onboardingStep || 1;
  const progress = Math.min(5, Math.max(1, step));
  return (
    <section className="section">
      <h1>Set up your account</h1>
      <div className="progress" role="progressbar" aria-valuemin={1} aria-valuemax={5} aria-valuenow={progress} aria-label="Setup progress">
        <span style={{ width: `${(progress / 5) * 100}%` }} />
      </div>
      <p>Step {progress} of 5</p>
      <Flash code={query.error} />
      {step <= 1 ? <StepRole company={saved.company ?? ""} /> : null}
      {step === 2 ? <StepTypes selected={saved.types ?? []} /> : null}
      {step === 3 ? <StepDetails state={user.state ?? "FL"} /> : null}
      {step === 4 ? <StepReminders email={user.email} days={user.reminderDays} /> : null}
      {step >= 5 ? <Success saved={saved} days={user.reminderDays} /> : null}
    </section>
  );
}

function Later() {
  return (
    <form action={saveOnboarding}>
      <input type="hidden" name="later" value="1" />
      <button className="secondary" type="submit">I'll do this later</button>
    </form>
  );
}

function StepRole({ company }: { company: string }) {
  return (
    <form className="panel" action={saveOnboarding} data-testid="onboarding-form">
      <input type="hidden" name="step" value="1" />
      <div className="choice">
        <label><input type="radio" name="path" value="worker" defaultChecked /> I'm a worker</label>
        <label><input type="radio" name="path" value="employer" /> I'm an employer</label>
      </div>
      <Field label="Company name if you are an employer" name="company" defaultValue={company} />
      <button type="submit">Continue</button>
      <Later />
    </form>
  );
}

function StepTypes({ selected }: { selected: string[] }) {
  return (
    <form className="panel" action={saveOnboarding}>
      <input type="hidden" name="step" value="2" />
      <p>Pick the licenses you want to track. You can add more later.</p>
      {LICENSE_TYPES.map((type) => (
        <label className="choice" key={type.id}>
          <input type="checkbox" name="types" value={type.id} defaultChecked={selected.includes(type.id)} />
          <span className="icon-tile" aria-hidden="true">{type.abbr}</span>
          <span><strong>{type.name}</strong><br />{type.plain}</span>
        </label>
      ))}
      <button type="submit">Continue</button>
      <Later />
    </form>
  );
}

function StepDetails({ state }: { state: string }) {
  return (
    <form className="panel" action={saveOnboarding}>
      <input type="hidden" name="step" value="3" />
      <label className="field">
        <span>State</span>
        <select name="state" defaultValue={state}>
          {US_STATES.map((code) => <option key={code}>{code}</option>)}
        </select>
      </label>
      <Field label="License number (optional)" name="number" />
      <Field label="Expiration date" name="expires" type="date" />
      <label className="field">
        <span>Or upload a photo or PDF of the card</span>
        <input name="card" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" />
      </label>
      <button type="submit">Continue</button>
      <Later />
    </form>
  );
}

function StepReminders({ email, days }: { email: string; days: string }) {
  const picked = new Set(parseReminderDays(days));
  return (
    <form className="panel" action={saveOnboarding}>
      <input type="hidden" name="step" value="4" />
      <fieldset>
        <legend>Reminder timing</legend>
        {[90, 60, 30, 7, 0].map((day) => (
          <label className="check" key={day}>
            <input type="checkbox" name="days" value={day} defaultChecked={picked.has(day)} />
            <span>{day === 0 ? "On the expiration day" : `${day} days before`}</span>
          </label>
        ))}
      </fieldset>
      <Field label="Email for reminders" name="email" type="email" defaultValue={email} required />
      <label className="check">
        <input type="checkbox" name="email_ok" required />
        <span>This email is correct. Send reminders here.</span>
      </label>
      <button type="submit">Finish</button>
      <Later />
    </form>
  );
}

function Success({ saved, days }: { saved: Record<string, any>; days: string }) {
  const today = todayISO();
  const expires = typeof saved.expires === "string" ? saved.expires : "";
  const first = expires ? firstReminderDate(expires, parseReminderDays(days), today) : null;
  const typeId = Array.isArray(saved.types) ? String(saved.types[0] ?? "other") : "other";
  const state = typeof saved.state === "string" ? saved.state : "";
  const lookup = findLookup(typeId, state);
  return (
    <div className="panel" data-testid="onboarding-success">
      <h2>You're set</h2>
      <p>{first ? `Your first reminder date is ${first}.` : "Add an expiration date to schedule a reminder."}</p>
      {lookup?.url ? <p><a href={lookup.url} target="_blank" rel="noreferrer">Check my status</a> on {lookup.name}.</p> : <p>We don't have a public link for this one yet. Check the issuing agency.</p>}
      <p><a className="btn" href="/dashboard">Go to my dashboard</a></p>
    </div>
  );
}

function safeJson(value: string): Record<string, any> {
  try {
    return JSON.parse(value || "{}");
  } catch {
    return {};
  }
}
