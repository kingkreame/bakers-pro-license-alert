import Link from "next/link";
import { redirect } from "next/navigation";
import { CARD_COPY, TIP_COPY, paymentLinks, paymentMode } from "@/config";
import { LICENSE_TYPES } from "@/content/catalog";
import { US_STATES } from "@/config";
import { MVR_ENABLED } from "@/config";
import { Flash, Field, HealthBadge } from "@/components/ui";
import { currentUser } from "@/server/auth";
import { getDb } from "@/db";
import { memberships } from "@/db/schema";
import { eq } from "drizzle-orm";
import { viewsForUser } from "@/server/present";
import { healthScore, scoreLabel } from "@/lib/care";
import { addLicense, confirmCheck, confirmPhoneCode, consentInvite, deleteAccount, saveReminders, saveSmsAlerts, sendPhoneCode, startTip, updateExpiration, uploadCard } from "@/server/actions";
import { isSmsEnabled } from "@/config";
import { parseReminderDays } from "@/lib/reminders";

export const metadata = { title: "Your licenses" };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (user.role === "admin") redirect("/admin");
  const query = await searchParams;
  const db = await getDb();
  const views = await viewsForUser(db, user.id);
  const invites = await db.select().from(memberships).where(eq(memberships.userId, user.id));
  const links = paymentLinks();
  const mode = paymentMode();
  const picked = new Set(parseReminderDays(user.reminderDays));
  return (
    <section className="section">
      <h1>Your licenses</h1>
      <p>Hello {user.name}. {user.status === "pending" ? "Your application is waiting for a quick review. You can still add licenses." : null}</p>
      {!user.onboardingComplete ? <p><Link href="/onboarding">Finish setup</Link></p> : null}
      <Flash code={query.error} />
      {query.help ? <p className="flash" role="status">We got your note.</p> : null}
      {query.tip === "thanks" ? <p className="flash" role="status">Thanks. Stripe emails the receipt if the tip went through.</p> : null}
      <p><strong>Health score: {scoreLabel(healthScore(views.map((view) => view.health)))}</strong></p>
      <ul className="legend">
        {(["green", "yellow", "red", "gray"] as const).map((health) => (
          <li key={health}><HealthBadge health={health} /> {views.filter((view) => view.health === health).length}</li>
        ))}
      </ul>
      {invites.filter((invite) => invite.status === "invited").map((invite) => (
        <form key={invite.id} className="panel" action={consentInvite}>
          <input type="hidden" name="token" value={invite.token} />
          <p>An employer invited {invite.invitedEmail} to share license status.</p>
          <button name="choice" value="yes" type="submit">I agree</button>
          <button name="choice" value="no" className="secondary" type="submit">No thanks</button>
        </form>
      ))}
      <div className="grid">
        {views.map((view) => (
          <article className="card" key={view.id} id={view.type === "cdl" ? "check-status" : undefined}>
            <div className="health-row">
              <HealthBadge health={view.health} />
              <strong>{view.typeName}</strong>
              <span>{view.state}</span>
            </div>
            <p>{view.number || "No number yet"} · {view.daysLabel}</p>
            <p>{view.reason} {view.nextStep}</p>
            {view.lookupUrl ? <p><a href={view.lookupUrl} target="_blank" rel="noreferrer">Verify now</a> <span className="muted">({view.lookupName})</span></p> : <p>Check the issuing agency. We don't have a public link for this state.</p>}
            <form action={confirmCheck}>
              <input type="hidden" name="licenseId" value={view.id} />
              <button type="submit">I checked this today</button>
            </form>
            <form action={updateExpiration}>
              <input type="hidden" name="licenseId" value={view.id} />
              <Field label="New expiration if you renewed" name="expires" type="date" />
              <button type="submit">Save new date</button>
            </form>
            <form action={uploadCard} id="upload-card">
              <input type="hidden" name="licenseId" value={view.id} />
              <label className="field"><span>Upload card</span><input name="card" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required /></label>
              <button type="submit">Upload</button>
            </form>
          </article>
        ))}
      </div>
      <form className="panel" action={addLicense} id="add-license" data-testid="add-license">
        <h2>Add a license</h2>
        <label className="field"><span>Type</span><select name="type">{LICENSE_TYPES.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}</select></label>
        <label className="field"><span>State</span><select name="state" defaultValue={user.state ?? "FL"}>{US_STATES.map((state) => <option key={state}>{state}</option>)}</select></label>
        <Field label="Number (optional)" name="number" />
        <Field label="Issued" name="issued" type="date" />
        <Field label="Expiration" name="expires" type="date" />
        <label className="field"><span>Card photo or PDF</span><input name="card" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" /></label>
        <button type="submit">Save license</button>
      </form>
      <form className="panel" action={saveReminders} id="reminders">
        <h2>Reminders</h2>
        {[90, 60, 30, 7, 0].map((day) => (
          <label className="check" key={day}><input type="checkbox" name="days" value={day} defaultChecked={picked.has(day)} /><span>{day === 0 ? "On the day" : `${day} days before`}</span></label>
        ))}
        <label className="field"><span>Email schedule</span>
          <select name="digest" defaultValue={user.digestPreference}>
            <option value="daily">Daily health email</option>
            <option value="weekly">Weekly email</option>
            <option value="alerts_only">Alerts only</option>
            <option value="off">Stop emails</option>
          </select>
        </label>
        <button type="submit">Save reminders</button>
      </form>
      <section className="panel" id="sms">
        <h2>Weekly text</h2>
        {user.smsStop ? <p data-testid="sms-stop-state">Texts are off because a STOP reply was received.</p> : null}
        {!isSmsEnabled() ? <p>Texts are turned off. Email still works. Turning texts on later needs a paid texting service.</p> : (
          <>
            <form action={sendPhoneCode}>
              <label className="check"><input type="checkbox" name="sms_consent" /> <span>I agree to weekly license-health texts. About one text a week. Message and data rates may apply. Reply STOP to opt out or HELP for help.</span></label>
              <Field label="Mobile number" name="phone" defaultValue={user.phone ?? ""} />
              <button type="submit">Send code</button>
            </form>
            <form action={confirmPhoneCode}>
              <Field label="Code from the text" name="code" />
              <button type="submit">Confirm number</button>
            </form>
            <form action={saveSmsAlerts}>
              <label className="check"><input type="checkbox" name="sms_alerts" defaultChecked={user.smsAlerts} /><span>Also text me when a license turns Yellow or Red.</span></label>
              <button type="submit">Save text alerts</button>
            </form>
          </>
        )}
      </section>
      <section className="panel" id="tip">
        <h2>Leave a tip</h2>
        <p>{TIP_COPY}</p>
        {mode === "stripe" ? (
          <form action={startTip}>
            <Field label="Amount in dollars" name="amount" type="number" defaultValue="5" />
            <p>{CARD_COPY} Stripe emails the receipt.</p>
            <button type="submit">Leave a tip</button>
          </form>
        ) : links.tip ? <p><a className="btn" href={links.tip}>Pay what you can</a></p> : <p>The tip link is not set yet. Email us if you want to leave a tip.</p>}
      </section>
      <section className="panel">
        <h2>Your data</h2>
        <p><a href="/api/export">Download my data</a></p>
        <form action={deleteAccount}><button className="secondary" type="submit">Delete my account</button></form>
        {MVR_ENABLED ? null : <p>MVR via a licensed vendor is off. We never pull driving records.</p>}
      </section>
    </section>
  );
}
