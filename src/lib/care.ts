import { CUSTOM_QUOTE_SEAT_LIMIT, planById, TERM_OPTIONS, type TermYears } from "@/config";
import { diffDays } from "./dates";
import { computeHealth, type Health, type HealthInput } from "./health";

export function healthScore(healths: string[]): { green: number; total: number; percent: number | null } {
  const total = healths.length;
  const green = healths.filter((health) => health === "green").length;
  return { green, total, percent: total ? Math.round((green / total) * 100) : null };
}

export function scoreLabel(score: { percent: number | null }): string {
  return score.percent === null ? "No licenses yet" : `${score.percent}% green`;
}

/** Red, gray, and licenses with 7 days or fewer left need a person. */
export function careKind(health: Health, daysLeft: number | null): "red" | "gray" | "seven_day" | null {
  if (health === "red") return "red";
  if (health === "gray") return "gray";
  if (daysLeft !== null && daysLeft >= 0 && daysLeft <= 7) return "seven_day";
  return null;
}

export function slaHours(redAt: string | null, contactAt: string | null, nowIso: string): { hours: number | null; waiting: boolean } {
  if (!redAt) return { hours: null, waiting: false };
  const start = Date.parse(redAt);
  const end = Date.parse(contactAt ?? nowIso);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return { hours: null, waiting: !contactAt };
  return { hours: Math.max(0, Math.round((end - start) / 3_600_000)), waiting: !contactAt };
}

export function slaText(redAt: string | null, contactAt: string | null, nowIso: string): string {
  const sla = slaHours(redAt, contactAt, nowIso);
  if (sla.hours === null) return "No red flag yet";
  return sla.waiting ? `Waiting ${sla.hours} hours for a first contact` : `First contact in ${sla.hours} hours`;
}

export function shouldCopyEmployer(reminderKind: number, ccEnabled: boolean): boolean {
  return ccEnabled && (reminderKind === 60 || reminderKind === 30);
}

export function renewalAvoidedLapse(input: {
  previousExpires: string | null;
  nextExpires: string | null;
  today: string;
  healthBase: Omit<HealthInput, "expiresOn" | "today">;
}): boolean {
  if (!input.previousExpires || !input.nextExpires || input.nextExpires <= input.previousExpires) return false;
  const before = computeHealth({ ...input.healthBase, expiresOn: input.previousExpires, today: input.today });
  if (before.health !== "yellow") return false;
  if (before.daysLeft !== null && before.daysLeft < 0) return false;
  const after = computeHealth({ ...input.healthBase, expiresOn: input.nextExpires, today: input.today });
  return after.health !== "red";
}

export type TermQuote = {
  years: TermYears;
  discountPercent: number;
  yearlyPerSeatCents: number;
  totalYearlyCents: number;
  proposed: boolean;
  summary: string;
};

export function needsCustomQuote(seats: number): boolean {
  return seats > CUSTOM_QUOTE_SEAT_LIMIT;
}

export function termQuote(planId: string, years: number, seats: number, proposed = true): TermQuote | null {
  const plan = planById(planId);
  const option = TERM_OPTIONS.find((item) => item.years === years);
  if (!plan || !option || seats < 1 || needsCustomQuote(seats)) return null;
  const yearlyPerSeatCents = Math.round(plan.unitAmountCents * 12 * (1 - option.discountPercent / 100));
  return {
    years: option.years,
    discountPercent: option.discountPercent,
    yearlyPerSeatCents,
    totalYearlyCents: yearlyPerSeatCents * seats,
    proposed,
    summary: `${option.years}-year price is locked and billed once a year. Cancel at the end of any billing year. ${option.discountPercent}% off the monthly list price.`,
  };
}

export function monthlyReportLines(input: {
  orgName: string;
  asOf: string;
  healths: string[];
  expiring: { worker: string; label: string; daysLeft: number }[];
  lapsesAvoided: number;
}): string[] {
  const score = healthScore(input.healths);
  return [
    `${input.orgName} monthly license report`,
    `As of ${input.asOf}`,
    `Percent green: ${score.percent === null ? "n/a" : `${score.percent}%`} (${score.green} of ${score.total})`,
    `Expiring in the next 90 days: ${input.expiring.length}`,
    ...input.expiring.map((row) => `- ${row.worker} ${row.label}: ${row.daysLeft} days left`),
    `Lapses avoided: ${input.lapsesAvoided}`,
    "Lapses avoided means a yellow license got a new expiration date before it turned red.",
    "Not affiliated with any government agency.",
  ];
}

export function countExpiringWithin(daysList: (number | null)[], within = 90): number {
  return daysList.filter((days) => days !== null && days >= 0 && days <= within).length;
}

export function daysUntil(from: string, to: string): number {
  return diffDays(from, to);
}
