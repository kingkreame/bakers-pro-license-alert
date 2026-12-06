import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { TERM_PLANS_PROPOSED, showTermPlansOnPricing } from "@/config";
import { createMemoryDb } from "@/db";
import { careCases, licenses, memberships, organizations, outboundMessages, reminders, users } from "@/db/schema";
import { careKind, healthScore, monthlyReportLines, needsCustomQuote, renewalAvoidedLapse, shouldCopyEmployer, slaText, termQuote } from "@/lib/care";
import { textPdf } from "@/lib/pdf";
import { runDailyJob } from "@/server/job";

describe("client care", () => {
  it("scores a roster as percent green", () => {
    expect(healthScore(["green", "green", "yellow", "red"])).toEqual({ green: 2, total: 4, percent: 50 });
    expect(healthScore([]).percent).toBeNull();
  });

  it("opens care for red, gray, and 7-day licenses only", () => {
    expect(careKind("red", -3)).toBe("red");
    expect(careKind("gray", null)).toBe("gray");
    expect(careKind("yellow", 7)).toBe("seven_day");
    expect(careKind("yellow", 8)).toBeNull();
    expect(careKind("green", 200)).toBeNull();
  });

  it("counts the wait from a red flag to the first contact", () => {
    expect(slaText("2026-01-01T00:00:00.000Z", "2026-01-01T05:00:00.000Z", "2026-01-02T00:00:00.000Z")).toBe("First contact in 5 hours");
    expect(slaText("2026-01-01T00:00:00.000Z", null, "2026-01-01T03:00:00.000Z")).toBe("Waiting 3 hours for a first contact");
  });

  it("counts a yellow license renewed before it turns red", () => {
    const base = {
      hasAcceptedDocument: true,
      hasPendingDocument: false,
      needsReview: false,
      exclusionConfirmed: false,
      exclusionPossible: false,
      exclusionScreening: false,
      lastVerifiedOn: "2026-01-01",
      verificationResult: "verified",
    };
    expect(renewalAvoidedLapse({ previousExpires: "2026-03-01", nextExpires: "2027-03-01", today: "2026-02-01", healthBase: base })).toBe(true);
    expect(renewalAvoidedLapse({ previousExpires: "2026-01-01", nextExpires: "2027-01-01", today: "2026-02-01", healthBase: base })).toBe(false);
    expect(shouldCopyEmployer(60, true)).toBe(true);
    expect(shouldCopyEmployer(30, true)).toBe(true);
    expect(shouldCopyEmployer(90, true)).toBe(false);
    expect(shouldCopyEmployer(30, false)).toBe(false);
  });

  it("prices yearly terms off the monthly list and can hide them while proposed", () => {
    expect(TERM_PLANS_PROPOSED).toBe(true);
    expect(showTermPlansOnPricing()).toBe(false);
    const one = termQuote("starter", 1, 2);
    const five = termQuote("team", 5, 1);
    const ten = termQuote("office", 10, 1);
    expect(one?.discountPercent).toBe(10);
    expect(one?.yearlyPerSeatCents).toBe(Math.round(150 * 12 * 0.9));
    expect(one?.totalYearlyCents).toBe(one!.yearlyPerSeatCents * 2);
    expect(five?.discountPercent).toBe(15);
    expect(ten?.discountPercent).toBe(20);
    expect(five?.yearlyPerSeatCents).toBe(Math.round(300 * 12 * 0.85));
    expect(ten?.yearlyPerSeatCents).toBe(Math.round(500 * 12 * 0.8));
    expect(termQuote("starter", 1, 101)).toBeNull();
    expect(needsCustomQuote(100)).toBe(false);
    expect(needsCustomQuote(101)).toBe(true);
    expect(one?.summary).toContain("Cancel at the end of any billing year");
    expect(one?.summary).toContain("locked");
    const lines = monthlyReportLines({
      orgName: "Harbor Staffing",
      asOf: "2026-06-01",
      healths: ["green", "yellow"],
      expiring: [{ worker: "CNA Demo", label: "CNA FL", daysLeft: 40 }],
      lapsesAvoided: 1,
    });
    const pdf = Buffer.from(textPdf(lines)).toString("latin1");
    expect(pdf.startsWith("%PDF")).toBe(true);
    expect(pdf).toContain("Percent green: 50%");
    expect(pdf).toContain("Expiring in the next 90 days: 1");
    expect(pdf).toContain("Lapses avoided: 1");
  });

  it("copies the employer on a 30-day reminder and logs a verify check", async () => {
    const db = await createMemoryDb();
    const stamp = new Date().toISOString();
    await db.insert(users).values([
      { id: "owner", email: "owner@example.com", passwordHash: "x", name: "Owner", role: "employer", status: "active", organizationId: "org", unsubscribeToken: "o", digestPreference: "daily", createdAt: stamp, updatedAt: stamp },
      { id: "worker", email: "worker@example.com", passwordHash: "x", name: "Worker", role: "individual", status: "active", unsubscribeToken: "w", digestPreference: "daily", reminderDays: "30", createdAt: stamp, updatedAt: stamp },
    ]);
    await db.insert(organizations).values({ id: "org", name: "Harbor", ownerUserId: "owner", ccReminderEmails: true, createdAt: stamp });
    await db.insert(memberships).values({ id: "m", organizationId: "org", userId: "worker", invitedEmail: "worker@example.com", status: "consented", token: "t", invitedAt: stamp });
    await db.insert(licenses).values([
      {
        id: "lic",
        userId: "worker",
        type: "cdl",
        state: "FL",
        expiresOn: "2026-07-01",
        needsReview: false,
        lastVerifiedAt: "2026-06-01",
        createdAt: stamp,
        updatedAt: stamp,
      },
      {
        id: "expired",
        userId: "worker",
        type: "emt",
        state: "FL",
        expiresOn: "2026-05-01",
        needsReview: false,
        lastVerifiedAt: "2026-04-01",
        createdAt: stamp,
        updatedAt: stamp,
      },
    ]);
    await db.insert(reminders).values({ id: "r", licenseId: "lic", userId: "worker", kind: 30, scheduledFor: "2026-06-01", sentAt: null, skippedAt: null });
    await runDailyJob(db, { NODE_ENV: "test", EMAIL_DAILY_CAP: "100" }, "2026-06-01");
    const mail = await db.select().from(outboundMessages);
    expect(mail.some((row) => row.kind === "reminder-cc" && row.toAddress === "owner@example.com")).toBe(true);
    const [redCase] = await db.select().from(careCases).where(eq(careCases.licenseId, "expired"));
    expect(redCase?.kind).toBe("red");
    expect(redCase?.redAt).toBeTruthy();
  });
});
