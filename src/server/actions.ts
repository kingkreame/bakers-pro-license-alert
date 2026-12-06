"use server";

import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  appUrl,
  EMPLOYER_PLANS,
  exclusionScreeningEnabled,
  isSmsEnabled,
  paymentMode,
  SMS_CONSENT_COPY,
  stripeMode,
} from "@/config";
import { getDb } from "@/db";
import {
  careCases,
  documents,
  helpRequests,
  invoiceRequests,
  lapseEvents,
  licenses,
  memberships,
  organizations,
  outboundMessages,
  questions,
  reminders,
  users,
  verificationEvents,
} from "@/db/schema";
import { US_STATES } from "@/config";
import { LICENSE_TYPES, QUESTION_TOPICS } from "@/content/catalog";
import { inspectUpload } from "@/lib/files";
import { parseInviteCsv } from "@/lib/csv";
import { isHoneypotTripped, normalizePhone } from "@/lib/policy";
import { buildWelcomeEmail } from "@/lib/messages";
import { needsCustomQuote, renewalAvoidedLapse, termQuote } from "@/lib/care";
import { parseReminderDays, planReminders } from "@/lib/reminders";
import { portalParams, subscriptionCheckoutParams, tipCheckoutParams } from "@/lib/stripe-billing";
import { todayISO } from "@/lib/dates";
import { checkPassword, clearSessionCookie, clientIp, currentUser, hashCode, hashPassword, newToken, setSessionCookie, signSession } from "./auth";
import { deliverEmail, flushQueued } from "./mailer";
import { createSmsProvider } from "./sms";
import {
  allowRate,
  audit,
  docsForLicense,
  latestVerification,
  licenseById,
  membershipsForOrg,
  nid,
  nowIso,
  orgById,
  orgForOwner,
  pendingInvitesForEmail,
  recordConsent,
  userByEmail,
  userById,
  userByUnsubscribe,
} from "./store";

const emailSchema = z.string().trim().email().max(160);
const passwordSchema = z.string().min(10).max(200).regex(/[A-Za-z]/).regex(/[0-9]/);

function checked(formData: FormData, name: string): boolean {
  const value = formData.get(name);
  return value === "on" || value === "true" || value === "yes";
}

function text(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "").trim();
}

export async function signup(formData: FormData): Promise<void> {
  if (isHoneypotTripped(text(formData, "company_website"))) redirect("/apply?sent=1");
  const db = await getDb();
  const ip = await clientIp();
  if (!(await allowRate(db, `apply:${ip}`, 8, 60 * 60 * 1000))) redirect("/apply?error=rate");
  const name = text(formData, "name");
  const email = text(formData, "email").toLowerCase();
  const phone = text(formData, "phone");
  const password = text(formData, "password");
  const confirm = text(formData, "confirm");
  const rolePick = text(formData, "role") === "employer" ? "employer" : "individual";
  const state = text(formData, "state").toUpperCase();
  const company = text(formData, "company");
  const types = formData.getAll("types").map(String).filter((id) => LICENSE_TYPES.some((type) => type.id === id));
  if (name.length < 2 || !emailSchema.safeParse(email).success) redirect("/apply?error=invalid");
  if (!passwordSchema.safeParse(password).success) redirect("/apply?error=password");
  if (password !== confirm) redirect("/apply?error=match");
  if (!US_STATES.includes(state as (typeof US_STATES)[number])) redirect("/apply?error=invalid");
  if (!checked(formData, "consent_reminders") || !checked(formData, "consent_verify")) redirect("/apply?error=consent");
  if (!checked(formData, "agree")) redirect("/apply?error=terms");
  if (rolePick === "employer" && company.length < 2) redirect("/apply?error=invalid");
  if (await userByEmail(db, email)) redirect("/apply?error=exists");
  const id = nid();
  const createdAt = nowIso();
  const orgId = rolePick === "employer" ? nid() : null;
  await db.insert(users).values({
    id,
    email,
    passwordHash: await hashPassword(password),
    name,
    phone: phone || null,
    role: rolePick,
    state,
    status: "pending",
    organizationId: orgId,
    unsubscribeToken: newToken(),
    onboardingStep: 1,
    onboardingJson: JSON.stringify({ types }),
    reminderDays: "90,60,30,7,0",
    createdAt,
    updatedAt: createdAt,
  });
  if (orgId) {
    await db.insert(organizations).values({
      id: orgId,
      name: company,
      ownerUserId: id,
      licenseTypes: types.join(","),
      createdAt,
    });
  }
  await recordConsent(db, id, "reminders", ip);
  await recordConsent(db, id, "verification", ip);
  await recordConsent(db, id, "terms", ip, "draft");
  const invites = await pendingInvitesForEmail(db, email);
  for (const invite of invites) {
    if (!invite.userId) await db.update(memberships).set({ userId: id }).where(eq(memberships.id, invite.id));
  }
  await audit(db, { actorId: id, action: "signup", entityType: "user", entityId: id, ip });
  try {
    const user = await userById(db, id);
    if (user) await sendWelcome(db, user);
  } catch {
    // Email is queued or skipped. Signup still finishes.
  }
  await setSessionCookie(await signSession({ id, role: rolePick }));
  redirect("/onboarding");
}

async function sendWelcome(db: Awaited<ReturnType<typeof getDb>>, user: NonNullable<Awaited<ReturnType<typeof userById>>>) {
  const base = appUrl();
  const mail = buildWelcomeEmail({
    name: user.name,
    role: user.role,
    dashboardUrl: user.role === "employer" ? `${base}/employer` : `${base}/dashboard`,
    helpUrl: `${base}/getting-started`,
    unsubscribeUrl: `${base}/unsubscribe?token=${user.unsubscribeToken}`,
    postal: process.env.POSTAL_ADDRESS ?? "",
  });
  await deliverEmail(db, { userId: user.id, to: user.email, subject: mail.subject, text: mail.text, kind: "welcome" });
}

export async function login(formData: FormData): Promise<void> {
  const db = await getDb();
  const ip = await clientIp();
  const email = text(formData, "email").toLowerCase();
  if (!(await allowRate(db, `login:${ip}:${email}`, 10, 15 * 60 * 1000))) redirect("/login?error=rate");
  const user = await userByEmail(db, email);
  if (!user || user.status === "rejected" || !(await checkPassword(text(formData, "password"), user.passwordHash))) {
    redirect("/login?error=bad_login");
  }
  await setSessionCookie(await signSession(user));
  await audit(db, { actorId: user.id, action: "login", entityType: "user", entityId: user.id, ip });
  if (!user.onboardingComplete && !user.onboardingSkipped) redirect("/onboarding");
  if (user.role === "admin") redirect("/admin");
  if (user.role === "employer") redirect("/employer");
  redirect("/dashboard");
}

export async function logout(): Promise<void> {
  await clearSessionCookie();
  redirect("/");
}

export async function saveOnboarding(formData: FormData): Promise<void> {
  const user = await mustUser();
  const db = await getDb();
  if (text(formData, "later") === "1") {
    await db.update(users).set({ onboardingSkipped: true, updatedAt: nowIso() }).where(eq(users.id, user.id));
    redirect(user.role === "employer" ? "/employer" : "/dashboard");
  }
  const step = Number(text(formData, "step") || user.onboardingStep || 1);
  const saved = readJson(user.onboardingJson);
  if (step <= 1) {
    const path = text(formData, "path") === "employer" ? "employer" : "worker";
    const role = path === "employer" ? "employer" : "individual";
    let organizationId = user.organizationId;
    if (role === "employer") {
      const company = text(formData, "company") || saved.company || `${user.name} team`;
      if (!organizationId) {
        organizationId = nid();
        await db.insert(organizations).values({ id: organizationId, name: company, ownerUserId: user.id, createdAt: nowIso() });
      } else {
        await db.update(organizations).set({ name: company }).where(eq(organizations.id, organizationId));
      }
      saved.company = company;
    }
    saved.path = path;
    await db.update(users).set({ role, organizationId, onboardingStep: 2, onboardingJson: JSON.stringify(saved), updatedAt: nowIso() }).where(eq(users.id, user.id));
    redirect("/onboarding");
  }
  if (step === 2) {
    const types = formData.getAll("types").map(String).filter((id) => LICENSE_TYPES.some((type) => type.id === id));
    if (!types.length) redirect("/onboarding?error=invalid");
    saved.types = types;
    if (user.organizationId) await db.update(organizations).set({ licenseTypes: types.join(",") }).where(eq(organizations.id, user.organizationId));
    await db.update(users).set({ onboardingStep: 3, onboardingJson: JSON.stringify(saved), updatedAt: nowIso() }).where(eq(users.id, user.id));
    redirect("/onboarding");
  }
  if (step === 3) {
    const state = text(formData, "state").toUpperCase();
    const expiresOn = text(formData, "expires");
    const number = text(formData, "number");
    if (!US_STATES.includes(state as (typeof US_STATES)[number])) redirect("/onboarding?error=invalid");
    const file = formData.get("card");
    let upload: { name: string; mime: string; base64: string; size: number } | null = null;
    if (file instanceof File && file.size > 0) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const sniffed = inspectUpload(bytes);
      if (!sniffed.ok) redirect("/onboarding?error=file");
      upload = { name: file.name.slice(0, 120), mime: sniffed.mime, base64: Buffer.from(bytes).toString("base64"), size: bytes.byteLength };
    }
    const worker = saved.path !== "employer";
    if (worker && !expiresOn && !upload) redirect("/onboarding?error=invalid");
    saved.state = state;
    saved.number = number;
    saved.expires = expiresOn;
    saved.createdLicenseIds = saved.createdLicenseIds ?? [];
    if (!saved.createdLicenseIds.length && (expiresOn || upload || number)) {
      const types: string[] = saved.types?.length ? saved.types : ["other"];
      for (let index = 0; index < types.length; index++) {
        const licenseId = nid();
        const stamp = nowIso();
        await db.insert(licenses).values({
          id: licenseId,
          userId: user.id,
          type: types[index],
          state,
          licenseNumber: types.length === 1 ? number || null : null,
          expiresOn: expiresOn || null,
          needsReview: Boolean(upload) && index === 0,
          createdAt: stamp,
          updatedAt: stamp,
        });
        if (upload && index === 0) {
          await db.insert(documents).values({
            id: nid(),
            licenseId,
            userId: user.id,
            fileName: upload.name,
            mimeType: upload.mime,
            sizeBytes: upload.size,
            dataBase64: upload.base64,
            reviewStatus: "pending",
            createdAt: stamp,
          });
        }
        await scheduleReminders(db, licenseId, user.id, expiresOn, user.reminderDays);
        saved.createdLicenseIds.push(licenseId);
      }
    }
    await db.update(users).set({ state, onboardingStep: 4, onboardingJson: JSON.stringify(saved), updatedAt: nowIso() }).where(eq(users.id, user.id));
    redirect("/onboarding");
  }
  const days = formData.getAll("days").map((value) => Number(value)).filter((value) => [90, 60, 30, 7, 0].includes(value));
  if (!checked(formData, "email_ok")) redirect("/onboarding?error=consent");
  const nextEmail = text(formData, "email").toLowerCase();
  if (!emailSchema.safeParse(nextEmail).success) redirect("/onboarding?error=email");
  if (nextEmail !== user.email && (await userByEmail(db, nextEmail))) redirect("/onboarding?error=exists");
  const reminderDays = (days.length ? days : [90, 60, 30, 7, 0]).join(",");
  await db.update(users).set({
    email: nextEmail,
    reminderDays,
    onboardingStep: 5,
    onboardingComplete: true,
    onboardingSkipped: false,
    updatedAt: nowIso(),
  }).where(eq(users.id, user.id));
  redirect("/onboarding");
}

async function scheduleReminders(db: Awaited<ReturnType<typeof getDb>>, licenseId: string, userId: string, expiresOn: string, reminderDays: string) {
  if (!expiresOn) return;
  const today = todayISO();
  for (const plan of planReminders(expiresOn, parseReminderDays(reminderDays), today)) {
    await db.insert(reminders).values({
      id: nid(),
      licenseId,
      userId,
      kind: plan.kind,
      scheduledFor: plan.scheduledFor,
      sentAt: null,
      skippedAt: plan.status === "skip" ? nowIso() : null,
    });
  }
}

export async function addLicense(formData: FormData): Promise<void> {
  const user = await mustUser();
  const db = await getDb();
  const type = text(formData, "type");
  const state = text(formData, "state").toUpperCase();
  const expiresOn = text(formData, "expires");
  if (!LICENSE_TYPES.some((item) => item.id === type) || !US_STATES.includes(state as (typeof US_STATES)[number])) {
    redirect("/dashboard?error=invalid");
  }
  const id = nid();
  const stamp = nowIso();
  await db.insert(licenses).values({
    id,
    userId: user.id,
    type,
    state,
    licenseNumber: text(formData, "number") || null,
    issuedOn: text(formData, "issued") || null,
    expiresOn: expiresOn || null,
    needsReview: !expiresOn,
    createdAt: stamp,
    updatedAt: stamp,
  });
  await scheduleReminders(db, id, user.id, expiresOn, user.reminderDays);
  await audit(db, { actorId: user.id, action: "license.create", entityType: "license", entityId: id });
  const file = formData.get("card");
  if (file instanceof File && file.size > 0) await storeUpload(db, user.id, id, file);
  redirect("/dashboard");
}

export async function uploadCard(formData: FormData): Promise<void> {
  const user = await mustUser();
  const db = await getDb();
  const license = await licenseById(db, text(formData, "licenseId"));
  if (!license || license.userId !== user.id) redirect("/dashboard?error=forbidden");
  const file = formData.get("card");
  if (!(file instanceof File)) redirect("/dashboard?error=file");
  await storeUpload(db, user.id, license.id, file);
  redirect("/dashboard");
}

async function storeUpload(db: Awaited<ReturnType<typeof getDb>>, userId: string, licenseId: string, file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const sniffed = inspectUpload(bytes);
  if (!sniffed.ok) redirect("/dashboard?error=file");
  await db.insert(documents).values({
    id: nid(),
    licenseId,
    userId,
    fileName: file.name.slice(0, 120) || "card",
    mimeType: sniffed.mime,
    sizeBytes: bytes.byteLength,
    dataBase64: Buffer.from(bytes).toString("base64"),
    reviewStatus: "pending",
    createdAt: nowIso(),
  });
  await db.update(licenses).set({ needsReview: true, updatedAt: nowIso() }).where(eq(licenses.id, licenseId));
}

export async function confirmCheck(formData: FormData): Promise<void> {
  const user = await mustUser();
  const db = await getDb();
  const license = await licenseById(db, text(formData, "licenseId"));
  if (!license || license.userId !== user.id) redirect("/dashboard?error=forbidden");
  const today = todayISO();
  await db.insert(verificationEvents).values({
    id: nid(),
    licenseId: license.id,
    actorId: user.id,
    result: "user_confirmed",
    note: "User recorded an official lookup.",
    source: "user",
    verifiedAt: today,
  });
  await db.update(licenses).set({ lastVerifiedAt: today, updatedAt: nowIso() }).where(eq(licenses.id, license.id));
  await audit(db, {
    actorId: user.id,
    action: "license.verify_now",
    entityType: "license",
    entityId: license.id,
    metadata: today,
    ip: await clientIp(),
  });
  redirect("/dashboard");
}

export async function updateExpiration(formData: FormData): Promise<void> {
  const user = await mustUser();
  const db = await getDb();
  const license = await licenseById(db, text(formData, "licenseId"));
  const nextExpires = text(formData, "expires");
  if (!license || license.userId !== user.id || !/^\d{4}-\d{2}-\d{2}$/.test(nextExpires)) redirect("/dashboard?error=invalid");
  const docs = await docsForLicense(db, license.id);
  const latest = await latestVerification(db, license.id);
  const avoided = renewalAvoidedLapse({
    previousExpires: license.expiresOn,
    nextExpires,
    today: todayISO(),
    healthBase: {
      hasAcceptedDocument: docs.some((doc) => doc.reviewStatus === "accepted"),
      hasPendingDocument: docs.some((doc) => doc.reviewStatus === "pending"),
      needsReview: license.needsReview,
      exclusionConfirmed: false,
      exclusionPossible: false,
      exclusionScreening: false,
      lastVerifiedOn: latest?.verifiedAt?.slice(0, 10) ?? license.lastVerifiedAt,
      verificationResult: latest?.result ?? null,
    },
  });
  await db.update(licenses).set({ expiresOn: nextExpires, updatedAt: nowIso() }).where(eq(licenses.id, license.id));
  if (avoided && license.expiresOn) {
    const share = await db.select().from(memberships).where(and(eq(memberships.userId, user.id), eq(memberships.status, "consented"))).limit(1);
    await db.insert(lapseEvents).values({
      id: nid(),
      licenseId: license.id,
      userId: user.id,
      organizationId: share[0]?.organizationId ?? null,
      fromExpires: license.expiresOn,
      toExpires: nextExpires,
      recordedAt: nowIso(),
    });
  }
  await audit(db, { actorId: user.id, action: "license.expiration", entityType: "license", entityId: license.id, metadata: nextExpires });
  redirect("/dashboard");
}

export async function saveReminders(formData: FormData): Promise<void> {
  const user = await mustUser();
  const db = await getDb();
  const days = formData.getAll("days").map(Number).filter((value) => [90, 60, 30, 7, 0].includes(value));
  const digest = text(formData, "digest");
  const preference = ["daily", "weekly", "alerts_only", "off"].includes(digest) ? digest : "daily";
  await db.update(users).set({
    reminderDays: (days.length ? days : [90, 60, 30, 7, 0]).join(","),
    digestPreference: preference,
    updatedAt: nowIso(),
  }).where(eq(users.id, user.id));
  if (user.organizationId) {
    const org = await orgById(db, user.organizationId);
    const checklist = readJson(org?.checklistJson);
    checklist.digestSet = true;
    await db.update(organizations).set({ checklistJson: JSON.stringify(checklist) }).where(eq(organizations.id, user.organizationId));
  }
  redirect(user.role === "employer" ? "/employer" : "/dashboard");
}

export async function sendPhoneCode(formData: FormData): Promise<void> {
  const user = await mustUser();
  if (!isSmsEnabled()) redirect("/dashboard?error=sms_off");
  if (!checked(formData, "sms_consent")) redirect("/dashboard?error=sms_consent");
  const phone = normalizePhone(text(formData, "phone"));
  if (!phone) redirect("/dashboard?error=phone");
  const db = await getDb();
  const code = String(Math.floor(100000 + Math.random() * 900000));
  await db.update(users).set({
    phone,
    phoneVerifyHash: hashCode(code),
    phoneVerifyExpires: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    smsOptIn: true,
    smsConsentAt: nowIso(),
    smsWeekly: true,
    updatedAt: nowIso(),
  }).where(eq(users.id, user.id));
  await recordConsent(db, user.id, "sms", await clientIp(), SMS_CONSENT_COPY);
  await createSmsProvider().send({ to: phone, body: `Baker's ProLic Alert code: ${code}. Reply STOP to opt out.` });
  redirect("/dashboard?sms=code");
}

export async function confirmPhoneCode(formData: FormData): Promise<void> {
  const user = await mustUser();
  const db = await getDb();
  const code = text(formData, "code");
  if (!user.phoneVerifyHash || !user.phoneVerifyExpires || user.phoneVerifyHash !== hashCode(code) || Date.parse(user.phoneVerifyExpires) < Date.now()) {
    redirect("/dashboard?error=code");
  }
  await db.update(users).set({ phoneVerifiedAt: nowIso(), phoneVerifyHash: null, phoneVerifyExpires: null, updatedAt: nowIso() }).where(eq(users.id, user.id));
  redirect("/dashboard?sms=on");
}

export async function saveSmsAlerts(formData: FormData): Promise<void> {
  const user = await mustUser();
  const db = await getDb();
  await db.update(users).set({ smsAlerts: checked(formData, "sms_alerts"), updatedAt: nowIso() }).where(eq(users.id, user.id));
  redirect("/dashboard");
}

export async function unsubscribe(formData: FormData): Promise<void> {
  const db = await getDb();
  const user = await userByUnsubscribe(db, text(formData, "token"));
  if (!user) redirect("/unsubscribe?error=invalid");
  await db.update(users).set({ digestPreference: "off", updatedAt: nowIso() }).where(eq(users.id, user.id));
  await audit(db, { actorId: user.id, action: "unsubscribe", entityType: "user", entityId: user.id });
  redirect(`/unsubscribe?done=1&token=${user.unsubscribeToken}`);
}

export async function deleteAccount(): Promise<void> {
  const user = await mustUser();
  const db = await getDb();
  await db.delete(outboundMessages).where(eq(outboundMessages.userId, user.id));
  if (user.organizationId && user.role === "employer") {
    await db.delete(memberships).where(eq(memberships.organizationId, user.organizationId));
    await db.delete(organizations).where(eq(organizations.id, user.organizationId));
  }
  await db.delete(users).where(eq(users.id, user.id));
  await audit(db, { action: "account.delete", entityType: "user", entityId: user.id });
  await clearSessionCookie();
  redirect("/?deleted=1");
}

export async function submitQuestion(formData: FormData): Promise<void> {
  if (isHoneypotTripped(text(formData, "company_website"))) redirect("/questions?sent=1");
  const db = await getDb();
  const ip = await clientIp();
  if (!(await allowRate(db, `q:${ip}`, 5, 60 * 60 * 1000))) redirect("/questions?error=rate");
  const body = text(formData, "body");
  const topic = text(formData, "topic");
  const email = text(formData, "email");
  if (body.length < 10 || body.length > 2000) redirect("/questions?error=invalid");
  if (!QUESTION_TOPICS.some((item) => item.id === topic)) redirect("/questions?error=invalid");
  if (email && !emailSchema.safeParse(email).success) redirect("/questions?error=email");
  await db.insert(questions).values({
    id: nid(),
    name: text(formData, "name") || null,
    email: email || null,
    body,
    topic,
    status: "pending",
    createdAt: nowIso(),
  });
  redirect("/questions?sent=1");
}

export async function submitHelp(formData: FormData): Promise<void> {
  if (isHoneypotTripped(text(formData, "company_website"))) redirect("/?help=1");
  const db = await getDb();
  const ip = await clientIp();
  if (!(await allowRate(db, `help:${ip}`, 5, 60 * 60 * 1000))) redirect("/?error=rate");
  const message = text(formData, "message");
  if (message.length < 5) redirect("/?error=invalid");
  await db.insert(helpRequests).values({
    id: nid(),
    name: text(formData, "name") || null,
    email: text(formData, "email") || null,
    phone: text(formData, "phone") || null,
    message,
    kind: checked(formData, "setup_help") ? "setup_help" : "contact",
    createdAt: nowIso(),
  });
  const back = text(formData, "back") || "/";
  redirect(`${back.split("?")[0]}?help=1`);
}

export async function inviteWorker(formData: FormData): Promise<void> {
  const user = await mustEmployer();
  const db = await getDb();
  const email = text(formData, "email").toLowerCase();
  const name = text(formData, "name") || email;
  if (!emailSchema.safeParse(email).success || !user.organizationId) redirect("/employer?error=email");
  await createInvite(db, user.organizationId, email, name);
  redirect("/employer?invited=1");
}

export async function inviteCsv(formData: FormData): Promise<void> {
  const user = await mustEmployer();
  const db = await getDb();
  const file = formData.get("csv");
  if (!(file instanceof File) || !user.organizationId) redirect("/employer?error=invalid");
  const rows = parseInviteCsv(await file.text());
  if (!rows.length) redirect("/employer?error=invalid");
  for (const row of rows.slice(0, 200)) await createInvite(db, user.organizationId, row.email, row.name);
  redirect("/employer?invited=1");
}

async function createInvite(db: Awaited<ReturnType<typeof getDb>>, organizationId: string, email: string, name: string) {
  const existing = await db.select().from(memberships).where(and(eq(memberships.organizationId, organizationId), eq(memberships.invitedEmail, email))).limit(1);
  if (existing.length) return;
  const account = await userByEmail(db, email);
  const token = newToken();
  await db.insert(memberships).values({
    id: nid(),
    organizationId,
    userId: account?.id ?? null,
    invitedEmail: email,
    invitedName: name,
    status: "invited",
    token,
    invitedAt: nowIso(),
  });
  const base = appUrl();
  try {
    await deliverEmail(db, {
      to: email,
      subject: "You are invited to share license status",
      text: `Hello ${name},\n\nA company invited you to share license status. Open ${base}/invite/${token} and agree only if you want them to see it.\n`,
      kind: "invite",
    });
  } catch {
    // The invite row still exists.
  }
}

export async function consentInvite(formData: FormData): Promise<void> {
  const user = await mustUser();
  const db = await getDb();
  const token = text(formData, "token");
  const [invite] = await db.select().from(memberships).where(eq(memberships.token, token)).limit(1);
  if (!invite || invite.invitedEmail !== user.email) redirect("/dashboard?error=forbidden");
  const agree = text(formData, "choice") === "yes";
  await db.update(memberships).set({
    userId: user.id,
    status: agree ? "consented" : "declined",
    consentedAt: agree ? nowIso() : null,
  }).where(eq(memberships.id, invite.id));
  redirect("/dashboard?invite=done");
}

export async function reviewRoster(): Promise<void> {
  const user = await mustEmployer();
  const db = await getDb();
  if (!user.organizationId) redirect("/employer");
  const org = await orgById(db, user.organizationId);
  const checklist = readJson(org?.checklistJson);
  checklist.rosterReviewed = true;
  await db.update(organizations).set({ checklistJson: JSON.stringify(checklist) }).where(eq(organizations.id, user.organizationId));
  redirect("/employer");
}

export async function requestInvoice(formData: FormData): Promise<void> {
  const user = await mustEmployer();
  const db = await getDb();
  if (!user.organizationId) redirect("/employer?error=invalid");
  const planId = text(formData, "plan");
  const seats = Number(text(formData, "seats"));
  const termYears = Number(text(formData, "term") || 0);
  const seatCount = Math.floor(seats);
  const custom = needsCustomQuote(seatCount);
  const quote = termYears && !custom ? termQuote(planId, termYears, seatCount) : null;
  if (!EMPLOYER_PLANS.some((plan) => plan.id === planId) || !Number.isFinite(seats) || seatCount < 1 || seatCount > 5000 || (termYears && !custom && !quote)) {
    redirect("/employer?error=invalid");
  }
  const note = [text(formData, "note"), custom ? "Custom quote: more than 100 workers." : ""].filter(Boolean).join(" ");
  await db.insert(invoiceRequests).values({
    id: nid(),
    organizationId: user.organizationId,
    userId: user.id,
    planId,
    seats: seatCount,
    note: note || null,
    termYears: quote?.years ?? 0,
    discountPercent: quote?.discountPercent ?? 0,
    amountCents: quote?.totalYearlyCents ?? null,
    createdAt: nowIso(),
  });
  const org = await orgById(db, user.organizationId);
  const checklist = readJson(org?.checklistJson);
  checklist.billingNoted = true;
  await db.update(organizations).set({ checklistJson: JSON.stringify(checklist) }).where(eq(organizations.id, user.organizationId));
  redirect("/employer?invoice=1");
}

export async function startCheckout(formData: FormData): Promise<void> {
  if (paymentMode() !== "stripe") redirect("/employer?error=stripe_off");
  const user = await mustEmployer();
  const secret = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secret) redirect("/employer?error=stripe_off");
  stripeMode(secret);
  const planId = text(formData, "plan") as (typeof EMPLOYER_PLANS)[number]["id"];
  const seats = Math.floor(Number(text(formData, "seats")));
  if (!user.organizationId || !EMPLOYER_PLANS.some((plan) => plan.id === planId) || seats < 1) redirect("/employer?error=invalid");
  const params = subscriptionCheckoutParams({ planId, seats, orgId: user.organizationId, email: user.email, appUrl: appUrl() });
  const session = await stripePost(secret, "/v1/checkout/sessions", params);
  redirect(String(session.url));
}

export async function openPortal(): Promise<void> {
  if (paymentMode() !== "stripe") redirect("/employer");
  const user = await mustEmployer();
  const db = await getDb();
  const secret = process.env.STRIPE_SECRET_KEY?.trim();
  const org = user.organizationId ? await orgById(db, user.organizationId) : null;
  if (!secret || !org?.stripeCustomerId) redirect("/employer?error=stripe_off");
  const session = await stripePost(secret, "/v1/billing_portal/sessions", portalParams(org.stripeCustomerId, `${appUrl()}/employer`));
  redirect(String(session.url));
}

export async function startTip(formData: FormData): Promise<void> {
  if (paymentMode() !== "stripe") redirect("/dashboard");
  const user = await mustUser();
  const secret = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secret) redirect("/dashboard?error=stripe_off");
  const amount = Math.round(Number(text(formData, "amount")) * 100);
  if (amount < 100 || amount > 50000) redirect("/dashboard?error=invalid");
  const params = tipCheckoutParams({ amountCents: amount, userId: user.id, email: user.email, appUrl: appUrl() });
  const session = await stripePost(secret, "/v1/checkout/sessions", params);
  redirect(String(session.url));
}

async function stripePost(secret: string, pathName: string, params: URLSearchParams): Promise<{ url?: string }> {
  const response = await fetch(`https://api.stripe.com${pathName}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: params,
  });
  if (!response.ok) redirect("/employer?error=invalid");
  return (await response.json()) as { url?: string };
}

export async function approveUser(formData: FormData): Promise<void> {
  await setUserStatus(text(formData, "userId"), "active");
}
export async function rejectUser(formData: FormData): Promise<void> {
  await setUserStatus(text(formData, "userId"), "rejected");
}
async function setUserStatus(userId: string, status: string) {
  const admin = await mustAdmin();
  const db = await getDb();
  await db.update(users).set({ status, updatedAt: nowIso() }).where(eq(users.id, userId));
  await audit(db, { actorId: admin.id, action: `user.${status}`, entityType: "user", entityId: userId });
  redirect("/admin");
}

export async function verifyLicense(formData: FormData): Promise<void> {
  const admin = await mustAdmin();
  const db = await getDb();
  const license = await licenseById(db, text(formData, "licenseId"));
  if (!license) redirect("/admin?error=invalid");
  const result = text(formData, "result");
  const note = text(formData, "note");
  const verifiedAt = text(formData, "date") || todayISO();
  if (!note || !["verified", "mismatch", "not_found", "unable"].includes(result)) redirect("/admin?error=invalid");
  await db.insert(verificationEvents).values({
    id: nid(),
    licenseId: license.id,
    actorId: admin.id,
    result,
    note,
    source: "manual",
    verifiedAt,
  });
  const accept = result === "verified";
  if (accept) {
    await db.update(documents).set({ reviewStatus: "accepted" }).where(and(eq(documents.licenseId, license.id), eq(documents.reviewStatus, "pending")));
  }
  await db.update(licenses).set({
    needsReview: !accept,
    lastVerifiedAt: verifiedAt.slice(0, 10),
    updatedAt: nowIso(),
  }).where(eq(licenses.id, license.id));
  await audit(db, { actorId: admin.id, action: "license.verify", entityType: "license", entityId: license.id, metadata: result });
  redirect("/admin");
}

export async function publishQuestion(formData: FormData): Promise<void> {
  const admin = await mustAdmin();
  const db = await getDb();
  const answer = text(formData, "answer");
  const id = text(formData, "id");
  if (answer.length < 2) redirect("/admin?error=invalid");
  await db.update(questions).set({ answer, status: "published", answeredBy: admin.id, publishedAt: nowIso() }).where(eq(questions.id, id));
  redirect("/admin");
}

export async function rejectQuestion(formData: FormData): Promise<void> {
  await mustAdmin();
  const db = await getDb();
  await db.update(questions).set({ status: "rejected" }).where(eq(questions.id, text(formData, "id")));
  redirect("/admin");
}

export async function markInvoice(formData: FormData): Promise<void> {
  const admin = await mustAdmin();
  const db = await getDb();
  const id = text(formData, "id");
  const [request] = await db.select().from(invoiceRequests).where(eq(invoiceRequests.id, id)).limit(1);
  if (!request) redirect("/admin?error=invalid");
  const status = text(formData, "status") === "canceled" ? "canceled" : "paid";
  await db.update(invoiceRequests).set({ status, adminNote: text(formData, "note") || null, resolvedAt: nowIso() }).where(eq(invoiceRequests.id, id));
  if (status === "paid") {
    await db.update(organizations).set({
      planId: request.planId,
      seats: request.seats,
      subscriptionStatus: "manual",
    }).where(eq(organizations.id, request.organizationId));
  }
  await audit(db, { actorId: admin.id, action: `invoice.${status}`, entityType: "invoice", entityId: id });
  redirect("/admin");
}

export async function clearExclusion(formData: FormData): Promise<void> {
  if (!exclusionScreeningEnabled()) redirect("/admin");
  const admin = await mustAdmin();
  const db = await getDb();
  await db.update(licenses).set({ exclusionFlag: false, possibleExclusion: false, exclusionOverride: "cleared", updatedAt: nowIso() }).where(eq(licenses.id, text(formData, "licenseId")));
  await audit(db, { actorId: admin.id, action: "exclusion.clear", entityType: "license", entityId: text(formData, "licenseId") });
  redirect("/admin");
}

export async function saveCcSetting(formData: FormData): Promise<void> {
  const user = await mustEmployer();
  const db = await getDb();
  if (!user.organizationId) redirect("/employer");
  await db.update(organizations).set({ ccReminderEmails: checked(formData, "cc") }).where(eq(organizations.id, user.organizationId));
  await audit(db, { actorId: user.id, action: "org.cc_reminders", entityType: "organization", entityId: user.organizationId, metadata: checked(formData, "cc") ? "on" : "off" });
  redirect("/employer");
}

export async function updateCare(formData: FormData): Promise<void> {
  const admin = await mustAdmin();
  const db = await getDb();
  const id = text(formData, "id");
  const [row] = await db.select().from(careCases).where(eq(careCases.id, id)).limit(1);
  if (!row) redirect("/admin?error=invalid");
  const handoff = text(formData, "handoff");
  await db.update(careCases).set({
    assignedTo: text(formData, "owner") || row.assignedTo,
    notes: text(formData, "notes") || row.notes,
    handoffNote: handoff || row.handoffNote,
    updatedAt: nowIso(),
  }).where(eq(careCases.id, id));
  await audit(db, { actorId: admin.id, action: handoff ? "care.handoff" : "care.update", entityType: "care_case", entityId: id, metadata: handoff || text(formData, "owner") });
  redirect("/admin");
}

export async function markContact(formData: FormData): Promise<void> {
  const admin = await mustAdmin();
  const db = await getDb();
  const id = text(formData, "id");
  const [row] = await db.select().from(careCases).where(eq(careCases.id, id)).limit(1);
  if (!row) redirect("/admin?error=invalid");
  const stamp = row.firstContactAt ?? nowIso();
  await db.update(careCases).set({ firstContactAt: stamp, updatedAt: nowIso() }).where(eq(careCases.id, id));
  await audit(db, { actorId: admin.id, action: "care.contact", entityType: "care_case", entityId: id, metadata: stamp });
  redirect("/admin");
}

export async function resendQueued(): Promise<void> {
  await mustAdmin();
  const db = await getDb();
  await flushQueued(db);
  redirect("/admin?mail=1");
}

async function mustUser() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return user;
}
async function mustEmployer() {
  const user = await mustUser();
  if (user.role !== "employer" && user.role !== "admin") redirect("/dashboard");
  return user;
}
async function mustAdmin() {
  const user = await mustUser();
  if (user.role !== "admin") redirect("/dashboard");
  return user;
}

function readJson(value: string | null | undefined): Record<string, any> {
  try {
    const parsed = JSON.parse(value || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

