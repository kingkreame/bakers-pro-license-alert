import { and, desc, eq, inArray } from "drizzle-orm";
import type { AppDb } from "@/db";
import {
  auditLog,
  consents,
  documents,
  helpRequests,
  invoiceRequests,
  licenses,
  memberships,
  organizations,
  outboundMessages,
  payments,
  questions,
  rateLimits,
  reminders,
  users,
  verificationEvents,
} from "@/db/schema";
import { rateDecision } from "@/lib/policy";

export function nid(): string {
  return crypto.randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}

export async function audit(
  db: AppDb,
  entry: { actorId?: string | null; action: string; entityType?: string; entityId?: string; metadata?: string; ip?: string },
): Promise<void> {
  await db.insert(auditLog).values({
    id: nid(),
    actorId: entry.actorId ?? null,
    action: entry.action,
    entityType: entry.entityType ?? null,
    entityId: entry.entityId ?? null,
    metadata: entry.metadata ?? null,
    ip: entry.ip ?? null,
    createdAt: nowIso(),
  });
}

export async function allowRate(db: AppDb, key: string, limit: number, windowMs: number): Promise<boolean> {
  const [row] = await db.select().from(rateLimits).where(eq(rateLimits.key, key)).limit(1);
  const decision = rateDecision(row?.hits ?? 0, row?.resetAt ?? null, Date.now(), limit, windowMs);
  if (row) await db.update(rateLimits).set({ hits: decision.hits, resetAt: decision.resetAt }).where(eq(rateLimits.key, key));
  else await db.insert(rateLimits).values({ key, hits: decision.hits, resetAt: decision.resetAt });
  return decision.allowed;
}

export async function userByEmail(db: AppDb, email: string) {
  const [row] = await db.select().from(users).where(eq(users.email, email.toLowerCase())).limit(1);
  return row ?? null;
}

export async function userById(db: AppDb, id: string) {
  const [row] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return row ?? null;
}

export async function userByUnsubscribe(db: AppDb, token: string) {
  const [row] = await db.select().from(users).where(eq(users.unsubscribeToken, token)).limit(1);
  return row ?? null;
}

export async function orgById(db: AppDb, id: string) {
  const [row] = await db.select().from(organizations).where(eq(organizations.id, id)).limit(1);
  return row ?? null;
}

export async function orgForOwner(db: AppDb, userId: string) {
  const [row] = await db.select().from(organizations).where(eq(organizations.ownerUserId, userId)).limit(1);
  return row ?? null;
}

export async function licensesForUser(db: AppDb, userId: string) {
  return db.select().from(licenses).where(eq(licenses.userId, userId));
}

export async function licenseById(db: AppDb, id: string) {
  const [row] = await db.select().from(licenses).where(eq(licenses.id, id)).limit(1);
  return row ?? null;
}

export async function docsForLicense(db: AppDb, licenseId: string) {
  return db.select().from(documents).where(eq(documents.licenseId, licenseId));
}

export async function docById(db: AppDb, id: string) {
  const [row] = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
  return row ?? null;
}

export async function latestVerification(db: AppDb, licenseId: string) {
  const [row] = await db
    .select()
    .from(verificationEvents)
    .where(eq(verificationEvents.licenseId, licenseId))
    .orderBy(desc(verificationEvents.verifiedAt))
    .limit(1);
  return row ?? null;
}

export async function membershipFor(db: AppDb, organizationId: string, userId: string) {
  const [row] = await db
    .select()
    .from(memberships)
    .where(and(eq(memberships.organizationId, organizationId), eq(memberships.userId, userId)))
    .limit(1);
  return row ?? null;
}

export async function membershipsForOrg(db: AppDb, organizationId: string) {
  return db.select().from(memberships).where(eq(memberships.organizationId, organizationId));
}

export async function pendingInvitesForEmail(db: AppDb, email: string) {
  return db.select().from(memberships).where(eq(memberships.invitedEmail, email.toLowerCase()));
}

export async function recordConsent(db: AppDb, userId: string, kind: string, ip: string, detail = ""): Promise<void> {
  await db.insert(consents).values({ id: nid(), userId, kind, grantedAt: nowIso(), ip, detail });
}

export async function listPublicQuestions(db: AppDb) {
  return db.select().from(questions).where(eq(questions.status, "published")).orderBy(desc(questions.publishedAt));
}

export async function listQuestions(db: AppDb) {
  return db.select().from(questions).orderBy(desc(questions.createdAt));
}

export async function listHelp(db: AppDb) {
  return db.select().from(helpRequests).orderBy(desc(helpRequests.createdAt));
}

export async function listInvoices(db: AppDb) {
  return db.select().from(invoiceRequests).orderBy(desc(invoiceRequests.createdAt));
}

export async function listPayments(db: AppDb) {
  return db.select().from(payments).orderBy(desc(payments.createdAt));
}

export async function listMessages(db: AppDb) {
  return db.select().from(outboundMessages).orderBy(desc(outboundMessages.createdAt)).limit(100);
}

export async function listUsers(db: AppDb) {
  return db.select().from(users).orderBy(desc(users.createdAt));
}

export async function pendingDocs(db: AppDb) {
  return db.select().from(documents).where(eq(documents.reviewStatus, "pending")).orderBy(desc(documents.createdAt));
}

export async function remindersForLicense(db: AppDb, licenseId: string) {
  return db.select().from(reminders).where(eq(reminders.licenseId, licenseId));
}

export async function usersByIds(db: AppDb, ids: string[]) {
  if (!ids.length) return [];
  return db.select().from(users).where(inArray(users.id, ids));
}

export async function allLicenses(db: AppDb) {
  return db.select().from(licenses);
}

export async function allUsers(db: AppDb) {
  return db.select().from(users);
}

export async function allMemberships(db: AppDb) {
  return db.select().from(memberships);
}

export async function allOrgs(db: AppDb) {
  return db.select().from(organizations);
}
