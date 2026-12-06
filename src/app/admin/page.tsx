import { redirect } from "next/navigation";
import { exclusionScreeningEnabled, formatUsd, MVR_ENABLED } from "@/config";
import { slaText } from "@/lib/care";
import { summarizeRevenue } from "@/lib/stripe-billing";
import { Flash, Field } from "@/components/ui";
import { currentUser } from "@/server/auth";
import { getDb } from "@/db";
import { allOrgs, listHelp, listInvoices, listMessages, listPayments, listQuestions, listUsers, pendingDocs } from "@/server/store";
import { approveUser, markContact, markInvoice, publishQuestion, rejectQuestion, rejectUser, resendQueued, updateCare, verifyLicense } from "@/server/actions";
import { auditLog, careCases } from "@/db/schema";
import { desc, eq } from "drizzle-orm";

export const metadata = { title: "Admin" };

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ error?: string; mail?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/dashboard");
  const query = await searchParams;
  const db = await getDb();
  const people = await listUsers(db);
  const docs = await pendingDocs(db);
  const qs = await listQuestions(db);
  const help = await listHelp(db);
  const invoices = await listInvoices(db);
  const pays = await listPayments(db);
  const orgs = await allOrgs(db);
  const money = summarizeRevenue({
    payments: pays.map((row) => ({ kind: row.kind, amountCents: row.amountCents, status: row.status })),
    orgs: orgs.map((row) => ({ planId: row.planId, seats: row.seats, subscriptionStatus: row.subscriptionStatus })),
  });
  const mail = await listMessages(db);
  const cases = await db.select().from(careCases).where(eq(careCases.status, "open"));
  const audits = await db.select().from(auditLog).orderBy(desc(auditLog.createdAt)).limit(40);
  const now = new Date().toISOString();
  return (
    <section className="section">
      <h1>Review queue</h1>
      <section className="panel" id="today">
        <h2>Today</h2>
        <p>Red, 7-day, and gray licenses that need a person.</p>
        {cases.filter((item) => item.kind === "red" || item.kind === "seven_day" || item.kind === "gray").map((item) => (
          <article key={item.id} className="card">
            <p><strong>{item.kind}</strong> · license {item.licenseId}</p>
            {item.kind === "red" ? <p>{slaText(item.redAt, item.firstContactAt, now)}</p> : null}
            <p>Owner: {item.assignedTo || "Unassigned"}</p>
            <p>{item.notes}</p>
            {item.handoffNote ? <p>Handoff: {item.handoffNote}</p> : null}
            <form action={updateCare}>
              <input type="hidden" name="id" value={item.id} />
              <Field label="Assigned owner" name="owner" defaultValue={item.assignedTo ?? ""} />
              <label className="field"><span>Notes</span><textarea name="notes" defaultValue={item.notes} /></label>
              <Field label="Handoff note" name="handoff" />
              <button type="submit">Save owner and notes</button>
            </form>
            <form action={markContact}>
              <input type="hidden" name="id" value={item.id} />
              <button type="submit">Contact made</button>
            </form>
          </article>
        ))}
        {cases.length === 0 ? <p>Nothing in today's queue.</p> : null}
      </section>
      <Flash code={query.error} />
      {query.mail ? <p className="flash" role="status">Tried to send queued email.</p> : null}
      <section className="panel" id="revenue">
        <h2>Revenue</h2>
        <p>Tips {formatUsd(money.tipsCents)} · Invoices {formatUsd(money.invoiceCents)} · Estimated monthly from active card plans {formatUsd(money.mrrCents)}</p>
        <p>Card numbers are not stored. Receipts are sent by Stripe when card checkout is on.</p>
        <ul>{pays.map((row) => <li key={row.id}>{row.kind} {formatUsd(row.amountCents)} {row.status}</li>)}</ul>
      </section>
      <section className="panel">
        <h2>Applications</h2>
        <ul>
          {people.filter((person) => person.status === "pending").map((person) => (
            <li key={person.id}>{person.name} · {person.email} · {person.role}
              <form action={approveUser}><input type="hidden" name="userId" value={person.id} /><button type="submit">Approve</button></form>
              <form action={rejectUser}><input type="hidden" name="userId" value={person.id} /><button className="secondary" type="submit">Reject</button></form>
            </li>
          ))}
        </ul>
      </section>
      <section className="panel">
        <h2>Uploads</h2>
        {docs.map((doc) => (
          <article key={doc.id}>
            <p>{doc.fileName} · {doc.mimeType}</p>
            <p><a href={`/api/documents/${doc.id}`}>Open file</a></p>
            <form action={verifyLicense}>
              <input type="hidden" name="licenseId" value={doc.licenseId} />
              <label className="field"><span>Result</span>
                <select name="result"><option value="verified">Verified</option><option value="mismatch">Mismatch</option><option value="not_found">Not found</option><option value="unable">Unable</option></select>
              </label>
              <Field label="Note" name="note" required />
              <Field label="Date" name="date" type="date" />
              <button type="submit">Save check</button>
            </form>
          </article>
        ))}
      </section>
      <section className="panel" data-testid="admin-questions">
        <h2>Questions</h2>
        {qs.filter((item) => item.status === "pending").map((item) => (
          <article key={item.id}>
            <p>{item.body}</p>
            <form action={publishQuestion}>
              <input type="hidden" name="id" value={item.id} />
              <label className="field"><span>Answer</span><textarea name="answer" required /></label>
              <button type="submit">Publish</button>
            </form>
            <form action={rejectQuestion}><input type="hidden" name="id" value={item.id} /><button className="secondary" type="submit">Reject</button></form>
          </article>
        ))}
      </section>
      <section className="panel">
        <h2>Help requests</h2>
        <ul>{help.map((item) => <li key={item.id}>{item.kind}: {item.message}</li>)}</ul>
      </section>
      <section className="panel">
        <h2>Invoice requests</h2>
        {invoices.map((item) => (
          <form key={item.id} action={markInvoice}>
            <input type="hidden" name="id" value={item.id} />
            <p>{item.planId} · {item.seats} seats · {item.status}</p>
            <Field label="Note" name="note" />
            <button name="status" value="paid" type="submit">Mark paid</button>
            <button name="status" value="canceled" className="secondary" type="submit">Cancel</button>
          </form>
        ))}
      </section>
      <section className="panel">
        <h2>Email queue</h2>
        <p>{mail.filter((row) => row.status === "queued").length} waiting. Sent mail stays in this list too.</p>
        <ul>{mail.slice(0, 20).map((row) => <li key={row.id}>{row.status}: {row.toAddress} — {row.subject}</li>)}</ul>
        <form action={resendQueued}><button type="submit">Send queued email</button></form>
      </section>
      <section className="panel">
        <h2>Users</h2>
        <ul>{people.map((person) => <li key={person.id}>{person.name} · {person.role} · {person.status} · {person.digestPreference}</li>)}</ul>
        <h2>Audit log</h2>
        <ul>
          {audits.map((item) => (
            <li key={item.id}>{item.createdAt.slice(0, 16)} · {item.action} · {item.entityType} {item.entityId} {item.metadata ? `· ${item.metadata}` : ""}</li>
          ))}
        </ul>
        <p>Automatic exclusion screening is {exclusionScreeningEnabled() ? "on" : "off"}.</p>
        {MVR_ENABLED ? null : <p>MVR via a licensed vendor is off. We never pull driving records.</p>}
      </section>
    </section>
  );
}
