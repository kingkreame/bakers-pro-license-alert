import { boolean, integer, pgTable, text, uniqueIndex } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  passwordHash: text("password_hash").notNull(),
  name: text("name").notNull(),
  phone: text("phone"),
  phoneVerifiedAt: text("phone_verified_at"),
  phoneVerifyHash: text("phone_verify_hash"),
  phoneVerifyExpires: text("phone_verify_expires"),
  role: text("role").notNull(),
  state: text("state"),
  status: text("status").notNull().default("pending"),
  organizationId: text("organization_id"),
  digestPreference: text("digest_preference").notNull().default("daily"),
  smsOptIn: boolean("sms_opt_in").notNull().default(false),
  smsConsentAt: text("sms_consent_at"),
  smsWeekly: boolean("sms_weekly").notNull().default(false),
  smsAlerts: boolean("sms_alerts").notNull().default(false),
  smsStop: boolean("sms_stop").notNull().default(false),
  unsubscribeToken: text("unsubscribe_token").notNull(),
  onboardingStep: integer("onboarding_step").notNull().default(1),
  onboardingJson: text("onboarding_json").notNull().default("{}"),
  onboardingComplete: boolean("onboarding_complete").notNull().default(false),
  onboardingSkipped: boolean("onboarding_skipped").notNull().default(false),
  reminderDays: text("reminder_days").notNull().default("90,60,30,7,0"),
  lastDigestOn: text("last_digest_on"),
  lastSmsOn: text("last_sms_on"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const organizations = pgTable("organizations", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  ownerUserId: text("owner_user_id").notNull(),
  licenseTypes: text("license_types").notNull().default(""),
  checklistJson: text("checklist_json").notNull().default("{}"),
  planId: text("plan_id"),
  seats: integer("seats").notNull().default(0),
  subscriptionStatus: text("subscription_status").notNull().default("none"),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  ccReminderEmails: boolean("cc_reminder_emails").notNull().default(true),
  createdAt: text("created_at").notNull(),
});

export const memberships = pgTable("memberships", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id").notNull(),
  userId: text("user_id"),
  invitedEmail: text("invited_email").notNull(),
  invitedName: text("invited_name"),
  status: text("status").notNull(),
  token: text("token").notNull(),
  invitedAt: text("invited_at").notNull(),
  consentedAt: text("consented_at"),
});

export const licenses = pgTable("licenses", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  type: text("type").notNull(),
  state: text("state").notNull(),
  licenseNumber: text("license_number"),
  issuedOn: text("issued_on"),
  expiresOn: text("expires_on"),
  needsReview: boolean("needs_review").notNull().default(false),
  exclusionFlag: boolean("exclusion_flag").notNull().default(false),
  exclusionOverride: text("exclusion_override"),
  exclusionSource: text("exclusion_source"),
  exclusionDetail: text("exclusion_detail"),
  possibleExclusion: boolean("possible_exclusion").notNull().default(false),
  lastHealth: text("last_health"),
  lastAlertedHealth: text("last_alerted_health"),
  lastVerifiedAt: text("last_verified_at"),
  redSince: text("red_since"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const documents = pgTable("documents", {
  id: text("id").primaryKey(),
  licenseId: text("license_id").notNull(),
  userId: text("user_id").notNull(),
  fileName: text("file_name").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  dataBase64: text("data_base64").notNull(),
  reviewStatus: text("review_status").notNull().default("pending"),
  createdAt: text("created_at").notNull(),
});

export const verificationEvents = pgTable("verification_events", {
  id: text("id").primaryKey(),
  licenseId: text("license_id").notNull(),
  actorId: text("actor_id"),
  result: text("result").notNull(),
  note: text("note"),
  source: text("source").notNull(),
  verifiedAt: text("verified_at").notNull(),
});

export const consents = pgTable("consents", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  kind: text("kind").notNull(),
  grantedAt: text("granted_at").notNull(),
  ip: text("ip"),
  detail: text("detail"),
});

export const reminders = pgTable("reminders", {
  id: text("id").primaryKey(),
  licenseId: text("license_id").notNull(),
  userId: text("user_id").notNull(),
  kind: integer("kind").notNull(),
  scheduledFor: text("scheduled_for").notNull(),
  sentAt: text("sent_at"),
  skippedAt: text("skipped_at"),
});

export const questions = pgTable("questions", {
  id: text("id").primaryKey(),
  name: text("name"),
  email: text("email"),
  body: text("body").notNull(),
  topic: text("topic").notNull(),
  status: text("status").notNull().default("pending"),
  answer: text("answer"),
  answeredBy: text("answered_by"),
  createdAt: text("created_at").notNull(),
  publishedAt: text("published_at"),
});

export const helpRequests = pgTable("help_requests", {
  id: text("id").primaryKey(),
  name: text("name"),
  email: text("email"),
  phone: text("phone"),
  message: text("message").notNull(),
  kind: text("kind").notNull(),
  status: text("status").notNull().default("open"),
  createdAt: text("created_at").notNull(),
});

export const invoiceRequests = pgTable("invoice_requests", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id").notNull(),
  userId: text("user_id").notNull(),
  planId: text("plan_id").notNull(),
  seats: integer("seats").notNull(),
  note: text("note"),
  status: text("status").notNull().default("open"),
  adminNote: text("admin_note"),
  termYears: integer("term_years").notNull().default(0),
  discountPercent: integer("discount_percent").notNull().default(0),
  amountCents: integer("amount_cents"),
  createdAt: text("created_at").notNull(),
  resolvedAt: text("resolved_at"),
});

export const payments = pgTable(
  "payments",
  {
    id: text("id").primaryKey(),
    stripeId: text("stripe_id").notNull(),
    kind: text("kind").notNull(),
    amountCents: integer("amount_cents").notNull(),
    currency: text("currency").notNull().default("usd"),
    status: text("status").notNull(),
    userId: text("user_id"),
    orgId: text("org_id"),
    planId: text("plan_id"),
    seats: integer("seats"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [uniqueIndex("payments_stripe_id_idx").on(table.stripeId)],
);

export const stripeEvents = pgTable("stripe_events", {
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  receivedAt: text("received_at").notNull(),
});

export const auditLog = pgTable("audit_log", {
  id: text("id").primaryKey(),
  actorId: text("actor_id"),
  action: text("action").notNull(),
  entityType: text("entity_type"),
  entityId: text("entity_id"),
  metadata: text("metadata"),
  ip: text("ip"),
  createdAt: text("created_at").notNull(),
});

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  hits: integer("hits").notNull(),
  resetAt: text("reset_at").notNull(),
});

export const outboundMessages = pgTable("outbound_messages", {
  id: text("id").primaryKey(),
  channel: text("channel").notNull(),
  userId: text("user_id"),
  toAddress: text("to_address").notNull(),
  subject: text("subject"),
  body: text("body").notNull(),
  kind: text("kind").notNull(),
  status: text("status").notNull(),
  error: text("error"),
  createdAt: text("created_at").notNull(),
  sentAt: text("sent_at"),
});

export const verificationLinks = pgTable("verification_links", {
  id: text("id").primaryKey(),
  licenseType: text("license_type").notNull(),
  state: text("state").notNull(),
  name: text("name").notNull(),
  url: text("url").notNull(),
  notes: text("notes").notNull().default(""),
  method: text("method").notNull(),
});

export const exclusionEntries = pgTable("exclusion_entries", {
  id: text("id").primaryKey(),
  source: text("source").notNull(),
  lastName: text("last_name"),
  firstName: text("first_name"),
  state: text("state"),
  npi: text("npi"),
  upin: text("upin"),
  exclType: text("excl_type"),
  exclDate: text("excl_date"),
});

export const exclusionMeta = pgTable("exclusion_meta", {
  source: text("source").primaryKey(),
  fetchedAt: text("fetched_at"),
  rowCount: integer("row_count").notNull().default(0),
  note: text("note"),
});

export const careCases = pgTable("care_cases", {
  id: text("id").primaryKey(),
  licenseId: text("license_id").notNull(),
  userId: text("user_id").notNull(),
  kind: text("kind").notNull(),
  assignedTo: text("assigned_to"),
  notes: text("notes").notNull().default(""),
  handoffNote: text("handoff_note"),
  openedAt: text("opened_at").notNull(),
  redAt: text("red_at"),
  firstContactAt: text("first_contact_at"),
  updatedAt: text("updated_at").notNull(),
  status: text("status").notNull().default("open"),
});

export const lapseEvents = pgTable("lapse_events", {
  id: text("id").primaryKey(),
  licenseId: text("license_id").notNull(),
  userId: text("user_id").notNull(),
  organizationId: text("organization_id"),
  fromExpires: text("from_expires").notNull(),
  toExpires: text("to_expires").notNull(),
  recordedAt: text("recorded_at").notNull(),
});
