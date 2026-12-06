import { redirect } from "next/navigation";
import { CARD_COPY, EMPLOYER_PLANS, formatUsd, paymentLinks, paymentMode } from "@/config";
import { employerChecklist } from "@/lib/policy";
import { Flash, Field, HealthBadge } from "@/components/ui";
import { currentUser } from "@/server/auth";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { inArray } from "drizzle-orm";
import { membershipsForOrg, orgById } from "@/server/store";
import { viewsForUser } from "@/server/present";
import { healthScore, scoreLabel, termQuote } from "@/lib/care";
import { TERM_OPTIONS, TERM_PLANS_PROPOSED } from "@/config";
import { inviteCsv, inviteWorker, requestInvoice, reviewRoster, saveCcSetting, saveReminders, startCheckout, openPortal } from "@/server/actions";
import { audit } from "@/server/store";
import { parseReminderDays } from "@/lib/reminders";

export const metadata = { title: "Employer roster" };

export default async function EmployerPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (user.role !== "employer" && user.role !== "admin") redirect("/dashboard");
  const query = await searchParams;
  const db = await getDb();
  const org = user.organizationId ? await orgById(db, user.organizationId) : null;
  const members = org ? await membershipsForOrg(db, org.id) : [];
  const checklistJson = safe(org?.checklistJson);
  const checks = employerChecklist({
    hasName: Boolean(org?.name),
    hasTypes: Boolean(org?.licenseTypes),
    inviteCount: members.length,
    consentCount: members.filter((member) => member.status === "consented").length,
    rosterReviewed: Boolean(checklistJson.rosterReviewed),
    billingNoted: Boolean(checklistJson.billingNoted) || (org?.subscriptionStatus !== "none" && Boolean(org)),
    digestSet: Boolean(checklistJson.digestSet),
  });
  const consentedIds = members.filter((member) => member.status === "consented" && member.userId).map((member) => member.userId!) ;
  const people = consentedIds.length ? await db.select().from(users).where(inArray(users.id, consentedIds)) : [];
  const roster = [];
  for (const person of people) {
    const views = await viewsForUser(db, person.id);
    for (const view of views) roster.push({ person: person.name, ...view });
  }
  const links = paymentLinks();
  const mode = paymentMode();
  const picked = new Set(parseReminderDays(user.reminderDays));
  const score = healthScore(roster.map((row) => row.health));
  if (org) await audit(db, { actorId: user.id, action: "roster.view", entityType: "organization", entityId: org.id });
  return (
    <section className="section">
      <h1>{org?.name ?? "Employer roster"}</h1>
      <p>You only see workers who agreed. Plan: {org?.planId ?? "not chosen"} · seats {org?.seats ?? 0} · {org?.subscriptionStatus}</p>
      <p><strong>Roster health score: {scoreLabel(score)}</strong></p>
      <p><a href="/api/employer/report">Download this month's PDF report</a></p>
      <Flash code={query.error} />
      {query.invited ? <p className="flash" role="status">Invites are in the list below.</p> : null}
      {query.invoice ? <p className="flash" role="status">Invoice request sent. We will mark the account paid after payment.</p> : null}
      {query.billing === "success" ? <p className="flash" role="status">Thanks. Stripe emails the receipt. The plan updates when Stripe notifies us.</p> : null}
      <section className="panel">
        <h2>Setup checklist</h2>
        <ul>
          {checks.map((item) => <li key={item.id}>{item.done ? "Done" : "To do"} — {item.label}</li>)}
        </ul>
        <form action={reviewRoster}><button type="submit">Mark roster reviewed</button></form>
      </section>
      <section className="panel" id="billing">
        <h2>Plans</h2>
        <p>Same tools on every plan. Price is per worker each month.</p>
        {mode === "links" ? <p>Launch payments use your payment link, or you can request an invoice.</p> : <p>{CARD_COPY} Stripe emails receipts. Manage cards in the Stripe customer portal.</p>}
        <div className="grid cards">
          {EMPLOYER_PLANS.map((plan) => (
            <article className="card" key={plan.id}>
              <h3>{plan.name}</h3>
              <p>{formatUsd(plan.unitAmountCents)} per worker / month</p>
              <p>{plan.blurb}</p>
              {mode === "stripe" ? (
                <form action={startCheckout}>
                  <input type="hidden" name="plan" value={plan.id} />
                  <Field label="Seats" name="seats" type="number" defaultValue={String(Math.max(1, consentedIds.length))} />
                  <button type="submit">Subscribe with Stripe</button>
                </form>
              ) : links[plan.id] ? <p><a className="btn" href={links[plan.id]}>Pay {plan.name}</a></p> : <p>Set a payment link for this plan.</p>}
            </article>
          ))}
        </div>
        {mode === "stripe" && org?.stripeCustomerId ? <form action={openPortal}><button type="submit">Manage billing</button></form> : null}
        {mode === "links" ? (
          <form action={requestInvoice} className="panel">
            <h3>Request an invoice</h3>
            <label className="field"><span>Plan</span><select name="plan">{EMPLOYER_PLANS.map((plan) => <option key={plan.id} value={plan.id}>{plan.name}</option>)}</select></label>
            <Field label="Seats" name="seats" type="number" defaultValue={String(Math.max(1, consentedIds.length))} />
            <label className="field"><span>Term</span>
              <select name="term" defaultValue="0">
                <option value="0">Monthly</option>
                {TERM_OPTIONS.map((term) => <option key={term.years} value={term.years}>{term.years}-year — {term.discountPercent}% off, billed yearly{TERM_PLANS_PROPOSED ? " (PROPOSED)" : ""}</option>)}
              </select>
            </label>
            {TERM_PLANS_PROPOSED ? <p>Yearly terms are PROPOSED. The price stays locked and you can cancel at the end of any billing year. Teams over 100 workers get a custom quote.</p> : <p>Teams over 100 workers get a custom quote.</p>}
            <ul>
              {EMPLOYER_PLANS.flatMap((plan) => TERM_OPTIONS.map((term) => {
                const quote = termQuote(plan.id, term.years, 1);
                return <li key={`${plan.id}-${term.years}`}>{plan.name} {term.years}-year: {quote ? formatUsd(quote.yearlyPerSeatCents) : ""} per worker each year</li>;
              }))}
            </ul>
            <label className="field"><span>Note</span><textarea name="note" /></label>
            <button type="submit">Request an invoice</button>
          </form>
        ) : null}
      </section>
      <form className="panel" action={inviteWorker} id="invite-email">
        <h2>Invite by email</h2>
        <Field label="Name" name="name" />
        <Field label="Email" name="email" type="email" required />
        <button type="submit">Send invite</button>
      </form>
      <form className="panel" action={inviteCsv} id="invite-csv" data-testid="invite-csv">
        <h2>Invite by CSV</h2>
        <label className="field"><span>CSV file with name and email</span><input name="csv" type="file" accept=".csv,text/csv" required /></label>
        <button type="submit">Upload CSV</button>
      </form>
      <div className="table-wrap panel">
        <h2>Roster</h2>
        <p><a href="/api/employer/export">Download CSV</a></p>
        <table>
          <thead><tr><th>Worker</th><th>License</th><th>Health</th><th>Days</th></tr></thead>
          <tbody>
            {roster.map((row) => (
              <tr key={row.id}><td>{row.person}</td><td>{row.typeName} {row.state}</td><td><HealthBadge health={row.health} /></td><td>{row.daysLabel}</td></tr>
            ))}
            {members.filter((member) => member.status !== "consented").map((member) => (
              <tr key={member.id}><td>{member.invitedName}</td><td>{member.invitedEmail}</td><td>{member.status}</td><td>—</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <form className="panel" action={saveCcSetting}>
        <h2>Copy your email on reminders</h2>
        <label className="check">
          <input type="checkbox" name="cc" defaultChecked={org?.ccReminderEmails !== false} />
          <span>Copy me on workers' 60-day and 30-day reminder emails. On by default.</span>
        </label>
        <button type="submit">Save reminder copies</button>
      </form>
      <form className="panel" action={saveReminders}>
        <h2>Roster email</h2>
        <input type="hidden" name="days" value={[...picked].join(",")} />
        {[90, 60, 30, 7, 0].map((day) => <input key={day} type="hidden" name="days" value={day} />)}
        <label className="field"><span>Schedule</span>
          <select name="digest" defaultValue={user.digestPreference}>
            <option value="daily">Daily roster email</option>
            <option value="weekly">Weekly email</option>
            <option value="alerts_only">Alerts only</option>
            <option value="off">Stop emails</option>
          </select>
        </label>
        <button type="submit">Save schedule</button>
      </form>
    </section>
  );
}

function safe(value?: string | null): Record<string, boolean> {
  try { return JSON.parse(value || "{}"); } catch { return {}; }
}
