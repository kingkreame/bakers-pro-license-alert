import { and, eq } from "drizzle-orm";
import { appUrl, emailDailyCap, exclusionScreeningEnabled, isSmsEnabled } from "@/config";
import type { AppDb } from "@/db";
import { careCases, licenses, memberships, organizations, outboundMessages, reminders, users } from "@/db/schema";
import { computeHealth, shouldAlert, type Health } from "@/lib/health";
import { careKind, shouldCopyEmployer } from "@/lib/care";
import { buildAlertEmail, buildAlertSms, buildDigestEmail, buildEmployerDigest, buildWeeklySms } from "@/lib/messages";
import { prioritizeAndCap } from "@/lib/policy";
import { parseReminderDays, selectRemindersToSend } from "@/lib/reminders";
import { shouldSendPeriodic, todayISO } from "@/lib/dates";
import { deliverEmail } from "./mailer";
import { createSmsProvider } from "./sms";
import { allLicenses, allMemberships, allOrgs, allUsers, docsForLicense, latestVerification, nowIso, remindersForLicense } from "./store";

type Planned = {
  priority: number;
  userId: string;
  to: string;
  subject: string;
  text: string;
  kind: string;
  after: () => Promise<void>;
};

export async function runDailyJob(db: AppDb, env: NodeJS.ProcessEnv = process.env, today = todayISO()): Promise<{ sent: number; queued: number; held: number; alerts: number }> {
  const screening = exclusionScreeningEnabled(env);
  const smsOn = isSmsEnabled(env);
  const provider = createSmsProvider(env);
  const base = appUrl(env);
  const postal = env.POSTAL_ADDRESS ?? "";
  const licenseRows = await allLicenses(db);
  const userRows = await allUsers(db);
  const orgs = await allOrgs(db);
  const memberRows = await allMemberships(db);
  const byUser = new Map(userRows.map((user) => [user.id, user]));
  const scored = new Map<string, { health: Health; daysLeft: number | null; reason: string; nextStep: string; label: string; userId: string }>();

  for (const license of licenseRows) {
    const docs = await docsForLicense(db, license.id);
    const latest = await latestVerification(db, license.id);
    const result = computeHealth({
      expiresOn: license.expiresOn,
      today,
      hasAcceptedDocument: docs.some((doc) => doc.reviewStatus === "accepted"),
      hasPendingDocument: docs.some((doc) => doc.reviewStatus === "pending"),
      needsReview: license.needsReview,
      exclusionConfirmed: screening && license.exclusionFlag && license.exclusionOverride !== "cleared",
      exclusionPossible: screening && license.possibleExclusion && license.exclusionOverride !== "cleared",
      exclusionScreening: screening,
      lastVerifiedOn: latest?.verifiedAt?.slice(0, 10) ?? license.lastVerifiedAt,
      verificationResult: latest?.result ?? null,
    });
    const label = `${license.type} ${license.state}`;
    scored.set(license.id, { ...result, label, userId: license.userId });
    const redSince = result.health === "red" ? license.redSince ?? `${today}T12:00:00.000Z` : license.redSince;
    await db.update(licenses).set({ lastHealth: result.health, redSince, updatedAt: nowIso() }).where(eq(licenses.id, license.id));
    await ensureCareCase(db, license.id, license.userId, careKind(result.health, result.daysLeft), redSince);
  }

  const planned: Planned[] = [];
  let alerts = 0;
  for (const license of licenseRows) {
    const view = scored.get(license.id);
    const user = byUser.get(license.userId);
    if (!view || !user || user.digestPreference === "off") continue;
    if (shouldAlert((license.lastAlertedHealth as Health | null) ?? null, view.health)) {
      alerts += 1;
      const unsub = `${base}/unsubscribe?token=${user.unsubscribeToken}`;
      const mail = buildAlertEmail({
        name: user.name,
        label: view.label,
        health: view.health,
        daysLabel: view.daysLeft === null ? "No date on file" : `${view.daysLeft} days left`,
        nextStep: view.nextStep,
        unsubscribeUrl: unsub,
        postal,
      });
      planned.push({
        priority: 0,
        userId: user.id,
        to: user.email,
        subject: mail.subject,
        text: mail.text,
        kind: "alert",
        after: async () => {
          await db.update(licenses).set({ lastAlertedHealth: view.health }).where(eq(licenses.id, license.id));
        },
      });
      if (smsOn && user.smsOptIn && user.phoneVerifiedAt && !user.smsStop && user.smsAlerts && user.phone) {
        const body = buildAlertSms({ label: view.label, health: view.health, daysLeft: view.daysLeft, link: `${base}/dashboard` });
        try {
          await provider.send({ to: user.phone, body });
          await db.insert(outboundMessages).values({
            id: crypto.randomUUID(),
            channel: "sms",
            userId: user.id,
            toAddress: user.phone,
            subject: null,
            body,
            kind: "alert",
            status: "sent",
            createdAt: nowIso(),
            sentAt: nowIso(),
          });
        } catch {
          // Texts stay optional. A provider failure must not stop email.
        }
      }
    }
  }

  for (const user of userRows) {
    const every = user.digestPreference === "weekly" ? 7 : 1;
    const wantsDigest = user.digestPreference === "daily" || user.digestPreference === "weekly";
    if (!wantsDigest || !shouldSendPeriodic(every, today, user.lastDigestOn)) continue;
    const unsub = `${base}/unsubscribe?token=${user.unsubscribeToken}`;
    if (user.role === "employer" && user.organizationId) {
      const org = orgs.find((row) => row.id === user.organizationId);
      const watched = memberRows.filter((row) => row.organizationId === user.organizationId && row.status === "consented" && row.userId);
      const lines = licenseRows
        .filter((license) => watched.some((row) => row.userId === license.userId))
        .map((license) => {
          const view = scored.get(license.id)!;
          const worker = byUser.get(license.userId);
          return {
            label: `${worker?.name ?? "Worker"} — ${view.label}`,
            health: view.health,
            daysLabel: view.daysLeft === null ? "No date" : `${view.daysLeft} days left`,
            nextStep: view.nextStep,
          };
        });
      const mail = buildEmployerDigest({ name: user.name, org: org?.name ?? "Roster", today, lines, unsubscribeUrl: unsub, postal });
      planned.push({
        priority: 1,
        userId: user.id,
        to: user.email,
        subject: mail.subject,
        text: mail.text,
        kind: "roster",
        after: async () => {
          await db.update(users).set({ lastDigestOn: today }).where(eq(users.id, user.id));
        },
      });
      continue;
    }
    const own = licenseRows.filter((license) => license.userId === user.id);
    if (!own.length && user.role === "employer") continue;
    const lines = own.map((license) => {
      const view = scored.get(license.id)!;
      return {
        label: view.label,
        health: view.health,
        daysLabel: view.daysLeft === null ? "No date" : `${view.daysLeft} days left`,
        nextStep: view.nextStep,
      };
    });
    const mail = buildDigestEmail({ name: user.name, today, lines, unsubscribeUrl: unsub, postal });
    planned.push({
      priority: 1,
      userId: user.id,
      to: user.email,
      subject: mail.subject,
      text: mail.text,
      kind: "digest",
      after: async () => {
        await db.update(users).set({ lastDigestOn: today }).where(eq(users.id, user.id));
        const offsets = parseReminderDays(user.reminderDays);
        for (const license of own) {
          if (!license.expiresOn) continue;
          const due = selectRemindersToSend(
            (await remindersForLicense(db, license.id)).map((row) => ({
              id: row.id,
              kind: row.kind,
              scheduledFor: row.scheduledFor,
              sentAt: row.sentAt,
              skippedAt: row.skippedAt,
            })),
            today,
          );
          if (due.send && offsets.includes(due.send.kind)) {
            await db.update(reminders).set({ sentAt: nowIso() }).where(eq(reminders.id, due.send.id));
            if (shouldCopyEmployer(due.send.kind, true)) await copyEmployers(db, user, license, due.send.kind, base, postal);
          }
          for (const skip of due.skip) await db.update(reminders).set({ skippedAt: nowIso() }).where(eq(reminders.id, skip.id));
        }
      },
    });
    if (smsOn && user.smsOptIn && user.phoneVerifiedAt && !user.smsStop && user.smsWeekly && user.phone && shouldSendPeriodic(7, today, user.lastSmsOn)) {
      const counts = { green: 0, yellow: 0, red: 0, gray: 0 };
      for (const license of own) counts[scored.get(license.id)!.health] += 1;
      const focus = own
        .map((license) => ({ license, view: scored.get(license.id)! }))
        .filter((row) => row.view.health === "yellow" || row.view.health === "red")
        .sort((a, b) => (a.view.daysLeft ?? 9999) - (b.view.daysLeft ?? 9999))[0];
      const body = buildWeeklySms({
        counts,
        highlight: focus ? { label: focus.view.label, daysLeft: focus.view.daysLeft } : undefined,
        link: `${base}/dashboard`,
      });
      try {
        await provider.send({ to: user.phone, body });
        await db.update(users).set({ lastSmsOn: today }).where(eq(users.id, user.id));
      } catch {
        // Leave lastSmsOn unset so a later run can try again.
      }
    }
  }

  const { send, hold } = prioritizeAndCap(planned, emailDailyCap(env));
  let sent = 0;
  let queued = 0;
  for (const item of send) {
    const result = await deliverEmail(db, { userId: item.userId, to: item.to, subject: item.subject, text: item.text, kind: item.kind });
    if (result.status === "sent") sent += 1;
    else queued += 1;
    await item.after();
  }
  for (const item of hold) {
    await db.insert(outboundMessages).values({
      id: crypto.randomUUID(),
      channel: "email",
      userId: item.userId,
      toAddress: item.to,
      subject: item.subject,
      body: item.text,
      kind: item.kind,
      status: "queued",
      error: "daily cap",
      createdAt: nowIso(),
    });
    queued += 1;
  }
  return { sent, queued, held: hold.length, alerts };
}

async function ensureCareCase(db: AppDb, licenseId: string, userId: string, kind: "red" | "gray" | "seven_day" | null, redSince: string | null) {
  const [open] = await db.select().from(careCases).where(and(eq(careCases.licenseId, licenseId), eq(careCases.status, "open"))).limit(1);
  if (!kind) {
    if (open) await db.update(careCases).set({ status: "closed", updatedAt: nowIso() }).where(eq(careCases.id, open.id));
    return;
  }
  if (!open) {
    await db.insert(careCases).values({
      id: crypto.randomUUID(),
      licenseId,
      userId,
      kind,
      openedAt: nowIso(),
      redAt: kind === "red" ? redSince : null,
      updatedAt: nowIso(),
      status: "open",
      notes: "",
    });
    return;
  }
  await db.update(careCases).set({
    kind,
    redAt: kind === "red" ? open.redAt ?? redSince : open.redAt,
    updatedAt: nowIso(),
  }).where(eq(careCases.id, open.id));
}

async function copyEmployers(
  db: AppDb,
  worker: { id: string; name: string },
  license: { id: string; type: string; state: string },
  kind: number,
  base: string,
  postal: string,
) {
  const shares = await db.select().from(memberships).where(and(eq(memberships.userId, worker.id), eq(memberships.status, "consented")));
  for (const share of shares) {
    const [org] = await db.select().from(organizations).where(eq(organizations.id, share.organizationId)).limit(1);
    if (!org || org.ccReminderEmails === false) continue;
    const [owner] = await db.select().from(users).where(eq(users.id, org.ownerUserId)).limit(1);
    if (!owner || owner.digestPreference === "off") continue;
    await deliverEmail(db, {
      userId: owner.id,
      to: owner.email,
      subject: `${kind}-day reminder for ${worker.name}`,
      text: [
        `Hello ${owner.name},`,
        "",
        `${worker.name} has a ${license.type} license in ${license.state} with ${kind} days left on the reminder schedule.`,
        "You are copied because roster reminder copies are on for your company.",
        `Roster: ${base}/employer`,
        postal,
      ].join("\n"),
      kind: "reminder-cc",
    });
  }
}
