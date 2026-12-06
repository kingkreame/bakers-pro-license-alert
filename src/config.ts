/**
 * Brand and product settings live here so a rename is a one-file change.
 * The planned domain is not purchased yet. Runtime links use APP_URL.
 */
export const BRAND_NAME = "Baker's Pro License Alert";
export const BRAND_SHORT = "Baker's ProLic Alert";
export const TAGLINE = "Free alerts that keep your license valid.";
export const HERO_LINE = "Never let your license lapse";
export const ABOVE_FOLD =
  "We remind you before your license or certification expires, and help you check it's still valid, free for workers.";
export const PLANNED_DOMAIN = "bakersprolicensealert.com";

export const CONTACT_EMAIL = "sentinelone@mail.grokbot.com";
export const CONTACT_PHONE_DISPLAY = "(863) 323-1471";
export const CONTACT_PHONE_TEL = "+18633231471";


/**
 * SHA-256 (hex) of the GitHub Actions cron secret. /api/cron/daily accepts a
 * Bearer token whose hash matches this, even when env CRON_SECRET differs.
 * This is a hash only; the secret itself is not in the repo.
 */
export const CRON_SECRET_SHA256 =
  "1090eb9963cb2c8869585ec2d5bccd71bba4fe8d1970a52c5d0db8f2c380dc66";

/**
 * SHA-256 (hex) of the one-time admin claim token for POST /api/admin/claim.
 * The token itself is not in the repo. The route is a no-op once an admin exists.
 */
export const ADMIN_CLAIM_SHA256 =
  "2c0621b34d56e052066c721b6d9f9a2c39cb32432048198680373fc820af38fe";

export const DISCLAIMER =
  "Not affiliated with any government agency. Always confirm status with the issuing agency.";

export const TIP_COPY =
  "Pay what you can. A tip is optional and does not change your free worker account.";
export const CARD_COPY =
  "Your card number is entered on Stripe's site. It never touches our server.";

export const SMS_CONSENT_COPY =
  "I agree to receive weekly license-health texts from Baker's Pro License Alert at this mobile number. About one text a week, plus a text if I opt in to Yellow or Red alerts. Message and data rates may apply. Reply STOP to opt out or HELP for help. Consent is not required to use the free email service.";

/** Driving records stay off. The DPPA and FCRA restrict MVRs. There is no switch that pulls them. */
export const MVR_ENABLED = false;

export const EMPLOYER_PLANS = [
  {
    id: "starter",
    name: "Starter",
    unitAmountCents: 150,
    blurb: "Roster, health colors, email alerts, invites, and CSV export.",
  },
  {
    id: "team",
    name: "Team",
    unitAmountCents: 300,
    blurb: "The same employer tools as Starter.",
  },
  {
    id: "office",
    name: "Office",
    unitAmountCents: 500,
    blurb: "The same employer tools as Starter.",
  },
] as const;

/**
 * Multi-year prices are proposed. While this is true they stay off the public
 * pricing page. Set it to false to show them. Invoice requests can still name them.
 */
export const TERM_PLANS_PROPOSED = true;

export const TERM_OPTIONS = [
  { years: 1, discountPercent: 10 },
  { years: 5, discountPercent: 15 },
  { years: 10, discountPercent: 20 },
] as const;

/** More than this many workers is a custom quote, not a listed term price. */
export const CUSTOM_QUOTE_SEAT_LIMIT = 100;

export type TermYears = (typeof TERM_OPTIONS)[number]["years"];

export function showTermPlansOnPricing(): boolean {
  return !TERM_PLANS_PROPOSED;
}

export type PlanId = (typeof EMPLOYER_PLANS)[number]["id"];

export function planById(id: string | null | undefined) {
  return EMPLOYER_PLANS.find((plan) => plan.id === id) ?? null;
}

export function appUrl(env: NodeJS.ProcessEnv = process.env): string {
  const raw = env.APP_URL?.trim() || "http://localhost:3000";
  return raw.replace(/\/$/, "");
}

export function emailDailyCap(env: NodeJS.ProcessEnv = process.env): number {
  const n = Number(env.EMAIL_DAILY_CAP ?? 100);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 100;
}

export function isSmsEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.SMS_ENABLED === "true";
}

/** Automatic exclusion screening stays off until a lawyer says otherwise. */
export function exclusionScreeningEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.EXCLUSION_SCREENING === "true";
}

export type PaymentMode = "links" | "stripe";

/** Launch uses payment links. Stripe Checkout is used only when PAYMENT_MODE=stripe. */
export function paymentMode(env: NodeJS.ProcessEnv = process.env): PaymentMode {
  return env.PAYMENT_MODE === "stripe" ? "stripe" : "links";
}

export type PaymentLinks = {
  tip: string;
  starter: string;
  team: string;
  office: string;
};

/** Default tip / pay-what-you-can link when env TIP_LINK is empty. */
export const DEFAULT_TIP_LINK = "https://cash.app/$FlRodRickCoolashell";

export function paymentLinks(env: NodeJS.ProcessEnv = process.env): PaymentLinks {
  const shared = env.EMPLOYER_PAYMENT_LINK?.trim() || "";
  return {
    tip: env.TIP_LINK?.trim() || DEFAULT_TIP_LINK,
    starter: env.PLAN_STARTER_LINK?.trim() || shared,
    team: env.PLAN_TEAM_LINK?.trim() || shared,
    office: env.PLAN_OFFICE_LINK?.trim() || shared,
  };
}

export function emailTransport(env: NodeJS.ProcessEnv = process.env): "resend" | "smtp" | "queue" {
  if (env.RESEND_API_KEY?.trim()) return "resend";
  if (env.SMTP_HOST?.trim()) return "smtp";
  return "queue";
}

export type StripeMode = "disabled" | "test" | "live";

/** Live vs test is only the key prefix. The checkout code is the same. */
export function stripeMode(secretKey: string | undefined | null): StripeMode {
  if (!secretKey) return "disabled";
  if (secretKey.startsWith("sk_live_")) return "live";
  if (secretKey.startsWith("sk_test_")) return "test";
  throw new Error("STRIPE_SECRET_KEY must start with sk_test_ or sk_live_");
}

export function formatUsd(cents: number): string {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export const REMINDER_OFFSETS = [90, 60, 30, 7, 0] as const;

export const US_STATES = [
  "AL","AK","AZ","AR","CA","CO","CT","DE","DC","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD",
  "MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD",
  "TN","TX","UT","VT","VA","WA","WV","WI","WY",
] as const;
