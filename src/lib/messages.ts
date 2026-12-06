import { BRAND_NAME, BRAND_SHORT, CONTACT_EMAIL, CONTACT_PHONE_DISPLAY, DISCLAIMER } from "@/config";

export type DigestLine = {
  label: string;
  health: string;
  daysLabel: string;
  nextStep: string;
};

function footer(unsubscribeUrl: string, postal: string): string {
  const address = postal.trim() || "Postal address: set POSTAL_ADDRESS before sending real email.";
  return [
    "",
    BRAND_NAME,
    DISCLAIMER,
    address,
    "You get this because you have an account and asked for license alerts.",
    `Unsubscribe: ${unsubscribeUrl}`,
    `Change how often we write: open your dashboard.`,
  ].join("\n");
}

export function buildWelcomeEmail(input: {
  name: string;
  role: string;
  dashboardUrl: string;
  helpUrl: string;
  unsubscribeUrl: string;
  postal: string;
}): { subject: string; text: string } {
  const employer = input.role === "employer";
  const steps = employer
    ? [
        "1. Add the license types your team tracks.",
        "2. Invite workers by email or by a CSV file.",
        "3. Ask each worker to agree before you view their licenses.",
      ]
    : [
        "1. Add each license or certification you hold.",
        "2. Upload a photo or PDF of the card.",
        "3. Choose your email reminders and open your dashboard.",
      ];
  return {
    subject: `Welcome to ${BRAND_NAME}`,
    text: [
      `Hello ${input.name},`,
      "",
      `Your ${BRAND_NAME} account is ready. Three setup steps:`,
      ...steps,
      "",
      `Open your dashboard: ${input.dashboardUrl}`,
      `Getting started: ${input.helpUrl}`,
      footer(input.unsubscribeUrl, input.postal),
    ].join("\n"),
  };
}

export function buildDigestEmail(input: {
  name: string;
  today: string;
  lines: DigestLine[];
  unsubscribeUrl: string;
  postal: string;
}): { subject: string; text: string } {
  const body = input.lines
    .map((line) => `${line.health.toUpperCase()} — ${line.label} — ${line.daysLabel}\nNext step: ${line.nextStep}`)
    .join("\n\n");
  return {
    subject: `License health for ${input.today}`,
    text: [`Hello ${input.name},`, "", `Here is your license health check for ${input.today}.`, "", body || "No licenses yet. Add one from your dashboard.", footer(input.unsubscribeUrl, input.postal)].join("\n"),
  };
}

export function buildAlertEmail(input: {
  name: string;
  label: string;
  health: string;
  daysLabel: string;
  nextStep: string;
  unsubscribeUrl: string;
  postal: string;
}): { subject: string; text: string } {
  return {
    subject: `Alert: ${input.label} is ${input.health}`,
    text: [
      `Hello ${input.name},`,
      "",
      `${input.label} changed to ${input.health.toUpperCase()}.`,
      input.daysLabel,
      `Next step: ${input.nextStep}`,
      footer(input.unsubscribeUrl, input.postal),
    ].join("\n"),
  };
}

export function buildEmployerDigest(input: {
  name: string;
  org: string;
  today: string;
  lines: DigestLine[];
  unsubscribeUrl: string;
  postal: string;
}): { subject: string; text: string } {
  return {
    subject: `Roster health for ${input.org} — ${input.today}`,
    text: [
      `Hello ${input.name},`,
      "",
      `Roster health for ${input.org} on ${input.today}.`,
      "",
      input.lines.map((line) => `${line.health.toUpperCase()} — ${line.label} — ${line.daysLabel}`).join("\n") ||
        "No consented workers yet.",
      footer(input.unsubscribeUrl, input.postal),
    ].join("\n"),
  };
}

export function buildWeeklySms(input: {
  counts: { green: number; yellow: number; red: number; gray: number };
  highlight?: { label: string; daysLeft: number | null };
  link: string;
}): string {
  const counts = input.counts;
  const parts = [
    counts.green ? `${counts.green} Green` : "",
    counts.yellow ? `${counts.yellow} Yellow` : "",
    counts.red ? `${counts.red} Red` : "",
    counts.gray ? `${counts.gray} Gray` : "",
  ].filter(Boolean);
  const summary = parts.length ? parts.join(", ") : "no licenses yet";
  const stop = " Reply STOP to opt out";
  let highlight = "";
  if (input.highlight && input.highlight.daysLeft !== null) {
    highlight = ` (${input.highlight.label} ${input.highlight.daysLeft} days)`;
  }
  const withHighlight = `${BRAND_SHORT}: ${summary}${highlight}. Details: ${input.link}.${stop}`;
  if (withHighlight.length <= 160) return withHighlight;
  const withLink = `${BRAND_SHORT}: ${summary}. Details: ${input.link}.${stop}`;
  if (withLink.length <= 160) return withLink;
  const plain = `${BRAND_SHORT}: ${summary}.${stop}`;
  if (plain.length <= 160) return plain;
  return `${BRAND_SHORT}: health update.${stop}`.slice(0, 160);
}

export function buildAlertSms(input: { label: string; health: string; daysLeft: number | null; link: string }): string {
  const days = input.daysLeft === null ? "no date" : `${input.daysLeft} days left`;
  const stop = " Reply STOP to opt out";
  const full = `${BRAND_SHORT}: ${input.label} is ${input.health}, ${days}. Details: ${input.link}.${stop}`;
  if (full.length <= 160) return full;
  const short = `${BRAND_SHORT}: ${input.label} is ${input.health}.${stop}`;
  return short.length <= 160 ? short : `${BRAND_SHORT}: alert.${stop}`;
}

export function inboundReply(kind: "stop" | "help" | "other"): string {
  if (kind === "stop") {
    return `${BRAND_SHORT}: You are opted out. No more texts. Email ${CONTACT_EMAIL} for help.`;
  }
  if (kind === "help") {
    return `${BRAND_SHORT}: Weekly license health texts. About 1 text a week. Msg and data rates may apply. Help: ${CONTACT_EMAIL} or ${CONTACT_PHONE_DISPLAY}. Reply STOP to opt out.`;
  }
  return `${BRAND_SHORT}: We did not understand that. Reply HELP for help or STOP to opt out.`;
}
