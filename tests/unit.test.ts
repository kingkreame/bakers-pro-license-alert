import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ABOVE_FOLD, BRAND_NAME, BRAND_SHORT, MVR_ENABLED, TAGLINE, emailTransport, exclusionScreeningEnabled, DEFAULT_TIP_LINK, paymentLinks, paymentMode, stripeMode } from "@/config";
import { en, es } from "@/content/copy";
import { GUIDES } from "@/content/catalog";
import { runBacktest } from "@/lib/backtest";
import { addDays, shouldSendPeriodic } from "@/lib/dates";
import { matchExclusion, parseOigCsv } from "@/lib/exclusions";
import { inspectUpload } from "@/lib/files";
import { computeHealth } from "@/lib/health";
import { buildAlertSms, buildWeeklySms, buildWelcomeEmail } from "@/lib/messages";
import { canViewLicense, classifyInboundSms, employerChecklist, isHoneypotTripped, mvrRequest, prioritizeAndCap, toPublicQuestion } from "@/lib/policy";
import { firstReminderDate, planReminders, selectRemindersToSend } from "@/lib/reminders";
import { signStripePayload, subscriptionCheckoutParams, summarizeRevenue, tipCheckoutParams, verifyStripeSignature } from "@/lib/stripe-billing";
import { parseInviteCsv } from "@/lib/csv";
import { TwilioSmsProvider, createSmsProvider } from "@/server/sms";

const base = {
  expiresOn: "2026-12-31",
  today: "2026-06-01",
  hasAcceptedDocument: true,
  hasPendingDocument: false,
  needsReview: false,
  exclusionConfirmed: false,
  exclusionPossible: false,
  lastVerifiedOn: "2026-05-01",
  verificationResult: "verified",
};

describe("health", () => {
  it("scores launch colors and ignores exclusion flags while screening is off", () => {
    expect(computeHealth({ ...base, today: "2026-01-01" }).health).toBe("green");
    expect(computeHealth({ ...base, today: "2026-11-01" }).health).toBe("yellow");
    expect(computeHealth({ ...base, today: "2026-12-31" }).health).toBe("yellow");
    expect(computeHealth({ ...base, today: "2027-01-01" }).health).toBe("red");
    expect(computeHealth({ ...base, hasAcceptedDocument: false }).health).toBe("yellow");
    expect(computeHealth({ ...base, hasAcceptedDocument: false, hasPendingDocument: true }).health).toBe("yellow");
    expect(computeHealth({ ...base, expiresOn: null }).health).toBe("gray");
    expect(computeHealth({ ...base, needsReview: true }).health).toBe("gray");
    expect(computeHealth({ ...base, lastVerifiedOn: null, verificationResult: null }).health).toBe("gray");
    expect(computeHealth({ ...base, exclusionConfirmed: true }).health).toBe("green");
    expect(computeHealth({ ...base, exclusionScreening: true, exclusionConfirmed: true }).health).toBe("red");
    expect(computeHealth({ ...base, exclusionScreening: true, exclusionPossible: true }).health).toBe("gray");
    expect(computeHealth({ ...base, today: "2027-01-01", exclusionScreening: true, exclusionConfirmed: true }).health).toBe("red");
  });
});

describe("reminders and access", () => {
  it("schedules future reminders and skips past ones", () => {
    const plan = planReminders("2026-04-10", [90, 60, 30, 7, 0], "2026-03-01");
    expect(plan.find((row) => row.kind === 90)?.status).toBe("skip");
    expect(plan.find((row) => row.kind === 30)?.status).toBe("scheduled");
    expect(firstReminderDate("2026-04-10", [90, 30, 0], "2026-03-01")).toBe("2026-03-11");
    const due = selectRemindersToSend(
      [
        { id: "a", kind: 90, scheduledFor: "2026-01-01", sentAt: null, skippedAt: null },
        { id: "b", kind: 30, scheduledFor: "2026-03-01", sentAt: null, skippedAt: null },
      ],
      "2026-03-15",
    );
    expect(due.send?.id).toBe("b");
    expect(due.skip.map((row) => row.id)).toEqual(["a"]);
  });

  it("lets an employer see only a consented worker in their org", () => {
    const employer = { id: "e", role: "employer", organizationId: "org" };
    expect(canViewLicense(employer, "w", { organizationId: "org", userId: "w", status: "consented" })).toBe(true);
    expect(canViewLicense(employer, "w", { organizationId: "org", userId: "w", status: "invited" })).toBe(false);
    expect(canViewLicense(employer, "w", { organizationId: "other", userId: "w", status: "consented" })).toBe(false);
    expect(canViewLicense({ id: "w", role: "individual", organizationId: null }, "w", null)).toBe(true);
    expect(canViewLicense({ id: "x", role: "individual", organizationId: null }, "w", null)).toBe(false);
  });
});

describe("questions, sms, payments, copy", () => {
  it("hides unanswered questions and email addresses", () => {
    expect(toPublicQuestion({ id: "1", name: "A", email: "a@b.com", body: "Q", topic: "cdl", status: "pending", answer: null, publishedAt: null })).toBeNull();
    const published = toPublicQuestion({ id: "1", name: "", email: "secret@b.com", body: "Q", topic: "cdl", status: "published", answer: "A", publishedAt: "2026-01-01" });
    expect(published).toMatchObject({ name: "Anonymous", answer: "A" });
    expect(JSON.stringify(published)).not.toContain("secret@b.com");
    expect(isHoneypotTripped("http://spam")).toBe(true);
    expect(isHoneypotTripped("  ")).toBe(false);
  });

  it("keeps texts short and off unless enabled", async () => {
    const body = buildWeeklySms({ counts: { green: 2, yellow: 1, red: 0, gray: 0 }, highlight: { label: "CDL", daysLeft: 45 }, link: "https://lw.example/d" });
    expect(body.length).toBeLessThanOrEqual(160);
    expect(body).toContain("STOP");
    expect(body).toContain(BRAND_SHORT);
    expect(buildAlertSms({ label: "CDL", health: "yellow", daysLeft: 10, link: "https://lw.example/d" })).toContain("STOP");
    expect(classifyInboundSms("stop")).toBe("stop");
    expect(classifyInboundSms("HELP")).toBe("help");
    expect(createSmsProvider({ SMS_ENABLED: "false" }).name).toBe("disabled");
    const calls: string[] = [];
    const provider = new TwilioSmsProvider(
      { TWILIO_ACCOUNT_SID: "AC", TWILIO_AUTH_TOKEN: "tok", TWILIO_FROM: "+15550001" },
      (async (url: string) => {
        calls.push(String(url));
        return new Response(JSON.stringify({ sid: "SM1" }), { status: 200 });
      }) as typeof fetch,
    );
    await provider.send({ to: "+15550002", body: "Hi" });
    expect(calls[0]).toContain("Messages.json");
    expect(createSmsProvider({ SMS_ENABLED: "true" }).name).toBe("console");
  });

  it("uses payment links by default and the same Stripe body for test or live keys", () => {
    expect(paymentMode({})).toBe("links");
    expect(paymentMode({ PAYMENT_MODE: "stripe" })).toBe("stripe");
    expect(paymentLinks({ TIP_LINK: "https://paypal.me/example", EMPLOYER_PAYMENT_LINK: "https://cash.app/example" }).starter).toContain("cash.app");
    expect(paymentLinks({}).tip).toBe(DEFAULT_TIP_LINK);
    expect(paymentLinks({ TIP_LINK: "" }).tip).toBe(DEFAULT_TIP_LINK);
    expect(paymentLinks({ TIP_LINK: "https://paypal.me/example" }).tip).toBe("https://paypal.me/example");
    expect(paymentLinks({}).starter).toBe("");
    expect(paymentLinks({}).office).toBe("");
    expect(stripeMode("sk_test_x")).toBe("test");
    expect(stripeMode("sk_live_x")).toBe("live");
    const body = subscriptionCheckoutParams({ planId: "team", seats: 4, orgId: "org_1", email: "a@example.com", appUrl: "https://example.com" });
    expect(body.get("mode")).toBe("subscription");
    expect(body.get("line_items[0][quantity]")).toBe("4");
    expect(body.get("line_items[0][price_data][unit_amount]")).toBe("300");
    expect(body.toString().toLowerCase()).not.toMatch(/card\[number\]|cvc/);
    const tip = tipCheckoutParams({ amountCents: 500, userId: "u", email: "a@example.com", appUrl: "https://example.com" });
    expect(tip.get("submit_type")).toBe("pay");
    expect(tip.get("line_items[0][price_data][product_data][name]")).toContain("Tip");
    const secret = "whsec_test";
    const payload = JSON.stringify({ id: "evt_1", type: "invoice.paid" });
    const header = signStripePayload(payload, secret, 1_700_000_000);
    expect(verifyStripeSignature(payload, header, secret, 1_700_000_000)).toBe(true);
    expect(verifyStripeSignature(payload, header, "nope", 1_700_000_000)).toBe(false);
    expect(verifyStripeSignature(payload, header, secret, 1_700_000_400)).toBe(false);
    expect(summarizeRevenue({
      payments: [{ kind: "tip", amountCents: 500, status: "paid" }, { kind: "subscription", amountCents: 1200, status: "paid" }],
      orgs: [{ planId: "team", seats: 4, subscriptionStatus: "active" }, { planId: "starter", seats: 10, subscriptionStatus: "manual" }],
    })).toMatchObject({ tipsCents: 500, invoiceCents: 1200, mrrCents: 1200 });
  });

  it("writes a three-step welcome email and keeps banned tip words out of the app", () => {
    const mail = buildWelcomeEmail({ name: "Ada", role: "individual", dashboardUrl: "https://example.com/dashboard", helpUrl: "https://example.com/getting-started", unsubscribeUrl: "https://example.com/unsubscribe?token=abc", postal: "1 Main" });
    expect(mail.text).toContain("1. ");
    expect(mail.text).toContain("2. ");
    expect(mail.text).toContain("3. ");
    expect(mail.text).toContain("Unsubscribe");
    expect(buildWelcomeEmail({ name: "Owner", role: "employer", dashboardUrl: "x", helpUrl: "y", unsubscribeUrl: "z", postal: "" }).text).toContain("Invite workers");
    expect(employerChecklist({ hasName: true, hasTypes: false, inviteCount: 0, consentCount: 0, rosterReviewed: false, billingNoted: false, digestSet: false }).filter((item) => item.done)).toHaveLength(1);
    expect(parseInviteCsv("name,email\nSam,sam@example.com\n")).toEqual([{ name: "Sam", email: "sam@example.com" }]);
    expect(MVR_ENABLED).toBe(false);
    expect(() => mvrRequest()).toThrow(/driving/i);
    expect(exclusionScreeningEnabled({})).toBe(false);
    expect(emailTransport({})).toBe("queue");
    expect(BRAND_NAME).toBe("Baker's Pro License Alert");
    expect(TAGLINE).toBe("Free alerts that keep your license valid.");
    expect(ABOVE_FOLD).toContain("free for workers");
    expect(en.aboveFold).toBe(ABOVE_FOLD);
    expect(es.hero.length).toBeGreaterThan(5);
    expect(GUIDES.length).toBeGreaterThanOrEqual(5);
    const banned = /donat|tax-deductible|tax deductible|licensewatch/i;
    for (const file of walk("src").concat(["README.md", "DEPLOY.md"]).filter((file) => exists(file))) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(banned);
    }
    expect(shouldSendPeriodic(7, addDays("2026-01-05", 7), "2026-01-05")).toBe(true);
    expect(shouldSendPeriodic(7, addDays("2026-01-05", 6), "2026-01-05")).toBe(false);
    const capped = prioritizeAndCap([{ id: "a", priority: 1 }, { id: "b", priority: 0 }], 1);
    expect(capped.send.map((item) => item.id)).toEqual(["b"]);
  });
});

describe("backtest", () => {
  it("passes the 120-day launch simulation", () => {
    const report = runBacktest({ smsEnabled: true });
    expect(report.failures).toEqual([]);
    expect(runBacktest({ smsEnabled: false }).sends.filter((row) => row.channel === "sms")).toHaveLength(0);
  });
});

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : full.endsWith(".ts") || full.endsWith(".tsx") || full.endsWith(".md") ? [full] : [];
  });
}

function exists(file: string): boolean {
  try {
    statSync(file);
    return true;
  } catch {
    return false;
  }
}

describe("exclusion parser", () => {
  it("confirms an NPI match and only flags a name match as possible", () => {
    const rows = parseOigCsv("LASTNAME,FIRSTNAME,STATE,NPI,UPIN,EXCLTYPE\nDOE,JANE,FL,1234567890,,1128\n");
    expect(matchExclusion({ first: "Jane", last: "Doe", state: "FL" }, rows).possible).toBe(true);
    expect(matchExclusion({ first: "Jane", last: "Doe", state: "FL" }, rows).confirmed).toBe(false);
    expect(matchExclusion({ first: "Other", last: "Person", state: "TX", npi: "1234567890" }, rows).confirmed).toBe(true);
  });
});

describe("uploads", () => {
  it("accepts a png and rejects other bytes", () => {
    const png = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"));
    expect(inspectUpload(png).ok).toBe(true);
    expect(inspectUpload(new Uint8Array([1, 2, 3, 4])).ok).toBe(false);
  });
});

import { bearerToken, secretEquals, sha256Hex, sha256HexEquals } from "@/lib/crypto";
import { cronAuthorized } from "@/lib/cron-auth";

describe("crypto helpers", () => {
  it("hashes and compares SHA-256 in constant time", () => {
    expect(sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(sha256HexEquals("abc", "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")).toBe(true);
    expect(sha256HexEquals("abd", "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")).toBe(false);
    expect(sha256HexEquals("abc", "zz")).toBe(false);
  });

  it("compares secrets and parses Bearer tokens", () => {
    expect(secretEquals("same", "same")).toBe(true);
    expect(secretEquals("same", "diff")).toBe(false);
    expect(secretEquals("short", "longer")).toBe(false);
    expect(bearerToken("Bearer secret-value")).toBe("secret-value");
    expect(bearerToken("bearer secret-value")).toBeNull();
    expect(bearerToken("Bearer ")).toBeNull();
    expect(bearerToken(null)).toBeNull();
  });
});

describe("cronAuthorized", () => {
  it("accepts the env CRON_SECRET Bearer token", () => {
    const env = { ...process.env, CRON_SECRET: "env-cron-secret", NODE_ENV: "production" };
    expect(cronAuthorized(env, "Bearer env-cron-secret")).toBe(true);
    expect(cronAuthorized(env, "Bearer wrong-secret")).toBe(false);
    expect(cronAuthorized(env, null)).toBe(false);
  });

  it("denies missing env secret in production when the hash also does not match", () => {
    const env = { ...process.env, CRON_SECRET: "", NODE_ENV: "production" };
    expect(cronAuthorized(env, "Bearer not-the-hash-secret")).toBe(false);
  });
});
