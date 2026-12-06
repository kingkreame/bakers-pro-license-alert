import { addDays } from "./dates";
import { computeHealth, shouldAlert, type Health } from "./health";
import { buildAlertSms, buildWeeklySms } from "./messages";
import { shouldSendPeriodic } from "./dates";

export const BACKTEST_START = "2026-01-05";
export const BACKTEST_DAYS = 120;

type SimLicense = {
  id: string;
  label: string;
  expiresOn: string | null;
  hasAcceptedDocument: boolean;
  hasPendingDocument: boolean;
  needsReview: boolean;
  exclusionConfirmed: boolean;
  exclusionPossible: boolean;
  lastVerifiedOn: string | null;
  verificationResult: string | null;
  lastAlerted: Health | null;
};

type SimUser = {
  id: string;
  name: string;
  role: "individual" | "employer";
  digest: "daily" | "weekly" | "alerts_only" | "off";
  smsOptIn: boolean;
  smsVerified: boolean;
  smsStop: boolean;
  smsWeekly: boolean;
  smsAlerts: boolean;
  lastDigestOn: string | null;
  lastSmsOn: string | null;
  licenses: SimLicense[];
  watches?: string[];
};

export type BacktestSend = {
  day: number;
  date: string;
  userId: string;
  channel: "email" | "sms";
  kind: string;
  body: string;
};

export type BacktestDay = {
  day: number;
  date: string;
  green: number;
  yellow: number;
  red: number;
  gray: number;
  emails: number;
  sms: number;
  alerts: number;
};

export type BacktestReport = {
  start: string;
  days: number;
  exclusionScreening: false;
  daily: BacktestDay[];
  sends: BacktestSend[];
  failures: string[];
  notes: string[];
};

const screening = false;

function license(partial: Partial<SimLicense> & Pick<SimLicense, "id" | "label">): SimLicense {
  return {
    expiresOn: null,
    hasAcceptedDocument: true,
    hasPendingDocument: false,
    needsReview: false,
    exclusionConfirmed: false,
    exclusionPossible: false,
    lastVerifiedOn: BACKTEST_START,
    verificationResult: "verified",
    lastAlerted: null,
    ...partial,
  };
}

function fixture(): SimUser[] {
  const start = BACKTEST_START;
  return [
    {
      id: "daily",
      name: "Daily Driver Demo",
      role: "individual",
      digest: "daily",
      smsOptIn: false,
      smsVerified: false,
      smsStop: false,
      smsWeekly: false,
      smsAlerts: false,
      lastDigestOn: null,
      lastSmsOn: null,
      licenses: [license({ id: "cdl", label: "CDL", expiresOn: addDays(start, 100) })],
    },
    {
      id: "weekly",
      name: "Weekly Aide Demo",
      role: "individual",
      digest: "weekly",
      smsOptIn: false,
      smsVerified: false,
      smsStop: false,
      smsWeekly: false,
      smsAlerts: false,
      lastDigestOn: null,
      lastSmsOn: null,
      licenses: [license({ id: "cna", label: "CNA", expiresOn: addDays(start, 40) })],
    },
    {
      id: "casey",
      name: "Alerts Only Demo",
      role: "individual",
      digest: "alerts_only",
      smsOptIn: false,
      smsVerified: false,
      smsStop: false,
      smsWeekly: false,
      smsAlerts: false,
      lastDigestOn: null,
      lastSmsOn: null,
      licenses: [
        license({
          id: "emt-missing",
          label: "EMT",
          expiresOn: addDays(start, 200),
          hasAcceptedDocument: false,
          hasPendingDocument: false,
        }),
      ],
    },
    {
      id: "drew",
      name: "Opted Out Demo",
      role: "individual",
      digest: "off",
      smsOptIn: false,
      smsVerified: false,
      smsStop: false,
      smsWeekly: false,
      smsAlerts: false,
      lastDigestOn: null,
      lastSmsOn: null,
      licenses: [license({ id: "drew-lic", label: "RN/LPN", expiresOn: addDays(start, 10) })],
    },
    {
      id: "finn",
      name: "No Date Demo",
      role: "individual",
      digest: "daily",
      smsOptIn: false,
      smsVerified: false,
      smsStop: false,
      smsWeekly: false,
      smsAlerts: false,
      lastDigestOn: null,
      lastSmsOn: null,
      licenses: [license({ id: "guard", label: "Security guard", expiresOn: null, needsReview: true })],
    },
    {
      id: "gale",
      name: "Alert Flip Demo",
      role: "individual",
      digest: "alerts_only",
      smsOptIn: false,
      smsVerified: false,
      smsStop: false,
      smsWeekly: false,
      smsAlerts: false,
      lastDigestOn: null,
      lastSmsOn: null,
      licenses: [license({ id: "gale-lic", label: "Electrician", expiresOn: addDays(start, 100) })],
    },
    {
      id: "harley",
      name: "Screening Off Demo",
      role: "individual",
      digest: "daily",
      smsOptIn: false,
      smsVerified: false,
      smsStop: false,
      smsWeekly: false,
      smsAlerts: false,
      lastDigestOn: null,
      lastSmsOn: null,
      licenses: [license({ id: "harley-lic", label: "Barber", expiresOn: addDays(start, 300) })],
    },
    {
      id: "eden",
      name: "Text User Demo",
      role: "individual",
      digest: "daily",
      smsOptIn: true,
      smsVerified: true,
      smsStop: false,
      smsWeekly: true,
      smsAlerts: false,
      lastDigestOn: null,
      lastSmsOn: null,
      licenses: [license({ id: "eden-lic", label: "Real estate", expiresOn: addDays(start, 400) })],
    },
    {
      id: "indy",
      name: "Text Alerts Demo",
      role: "individual",
      digest: "alerts_only",
      smsOptIn: true,
      smsVerified: true,
      smsStop: false,
      smsWeekly: false,
      smsAlerts: true,
      lastDigestOn: null,
      lastSmsOn: null,
      licenses: [license({ id: "indy-lic", label: "Contractor", expiresOn: addDays(start, 100) })],
    },
    {
      id: "harbor",
      name: "Harbor Staffing",
      role: "employer",
      digest: "daily",
      smsOptIn: false,
      smsVerified: false,
      smsStop: false,
      smsWeekly: false,
      smsAlerts: false,
      lastDigestOn: null,
      lastSmsOn: null,
      licenses: [],
      watches: ["daily", "weekly"],
    },
  ];
}

function score(lic: SimLicense, today: string) {
  return computeHealth({ ...lic, today, exclusionScreening: screening });
}

function smsAllowed(user: SimUser, enabled: boolean): boolean {
  return enabled && user.smsOptIn && user.smsVerified && !user.smsStop;
}

export function runBacktest(options?: { smsEnabled?: boolean }): BacktestReport {
  const smsEnabled = options?.smsEnabled !== false;
  const users = fixture();
  const dayBefore = addDays(BACKTEST_START, -1);
  for (const user of users) {
    for (const lic of user.licenses) lic.lastAlerted = score(lic, dayBefore).health;
  }
  const sends: BacktestSend[] = [];
  const daily: BacktestDay[] = [];
  for (let day = 0; day < BACKTEST_DAYS; day++) {
    const date = addDays(BACKTEST_START, day);
    if (day === 50) {
      const weekly = users.find((user) => user.id === "weekly");
      if (weekly) weekly.digest = "off";
    }
    if (day === 45) {
      const eden = users.find((user) => user.id === "eden");
      if (eden) eden.smsStop = true;
    }
    if (day === 25) {
      const harley = users.find((user) => user.id === "harley");
      const lic = harley?.licenses[0];
      if (lic) lic.exclusionConfirmed = true;
    }
    let emails = 0;
    let sms = 0;
    let alerts = 0;
    const counts = { green: 0, yellow: 0, red: 0, gray: 0 };
    for (const user of users) {
      if (user.role === "employer") continue;
      for (const lic of user.licenses) {
        const result = score(lic, date);
        counts[result.health] += 1;
        if (shouldAlert(lic.lastAlerted, result.health)) {
          if (user.digest !== "off") {
            sends.push({
              day,
              date,
              userId: user.id,
              channel: "email",
              kind: "alert",
              body: `${result.health} ${lic.label}`,
            });
            emails += 1;
            alerts += 1;
          }
          if (smsAllowed(user, smsEnabled) && user.smsAlerts) {
            const body = buildAlertSms({
              label: lic.label,
              health: result.health,
              daysLeft: result.daysLeft,
              link: "https://lw.example/d",
            });
            sends.push({ day, date, userId: user.id, channel: "sms", kind: "alert", body });
            sms += 1;
          }
          lic.lastAlerted = result.health;
        }
      }
    }
    for (const user of users) {
      if (user.role === "employer") {
        const every = user.digest === "weekly" ? 7 : 1;
        if (user.digest !== "off" && user.digest !== "alerts_only" && shouldSendPeriodic(every, date, user.lastDigestOn)) {
          sends.push({ day, date, userId: user.id, channel: "email", kind: "roster", body: "roster" });
          emails += 1;
          user.lastDigestOn = date;
        }
        continue;
      }
      const every = user.digest === "weekly" ? 7 : 1;
      if (user.digest !== "off" && user.digest !== "alerts_only" && shouldSendPeriodic(every, date, user.lastDigestOn)) {
        sends.push({ day, date, userId: user.id, channel: "email", kind: "digest", body: "digest" });
        emails += 1;
        user.lastDigestOn = date;
      }
      if (smsAllowed(user, smsEnabled) && user.smsWeekly && shouldSendPeriodic(7, date, user.lastSmsOn)) {
        const lines = user.licenses.map((lic) => score(lic, date));
        const countsSms = {
          green: lines.filter((line) => line.health === "green").length,
          yellow: lines.filter((line) => line.health === "yellow").length,
          red: lines.filter((line) => line.health === "red").length,
          gray: lines.filter((line) => line.health === "gray").length,
        };
        const focus = user.licenses
          .map((lic) => ({ lic, result: score(lic, date) }))
          .filter((row) => row.result.health === "yellow" || row.result.health === "red")
          .sort((a, b) => (a.result.daysLeft ?? 9999) - (b.result.daysLeft ?? 9999))[0];
        const body = buildWeeklySms({
          counts: countsSms,
          highlight: focus ? { label: focus.lic.label, daysLeft: focus.result.daysLeft } : undefined,
          link: "https://lw.example/d",
        });
        sends.push({ day, date, userId: user.id, channel: "sms", kind: "weekly", body });
        sms += 1;
        user.lastSmsOn = date;
      }
    }
    daily.push({ day, date, ...counts, emails, sms, alerts });
  }

  const failures: string[] = [];
  const of = (id: string, channel?: string) =>
    sends.filter((row) => row.userId === id && (!channel || row.channel === channel));
  if (of("drew").length !== 0) failures.push("opted-out user received a message");
  if (of("casey").length !== 0) failures.push("steady yellow alerts-only user received a message");
  if (of("gale", "email").length !== 2) failures.push(`gale alert emails ${of("gale", "email").length}`);
  if (of("indy", "sms").length !== 2) failures.push(`indy sms ${of("indy", "sms").length}`);
  if (of("indy", "email").length !== 2) failures.push(`indy emails ${of("indy", "email").length}`);
  if (of("eden", "sms").length !== 7) failures.push(`eden weekly sms ${of("eden", "sms").length}`);
  if (of("eden", "sms").some((row) => row.day >= 45)) failures.push("sms sent after STOP");
  if (of("harbor", "email").length !== 120) failures.push(`employer digests ${of("harbor", "email").length}`);
  if (of("daily", "email").filter((row) => row.kind === "alert").length !== 2) failures.push("daily driver alert count");
  if (of("daily", "email").filter((row) => row.kind === "digest").length !== 120) failures.push("daily driver digests");
  if (of("harley", "email").some((row) => row.kind === "alert")) failures.push("exclusion flag alerted while screening is off");
  const harleyDay = (n: number) => daily[n];
  if (harleyDay(25).green < 1) failures.push("expected a green license on day 25");
  const healthOn = (userId: string, licId: string, day: number) => {
    const user = fixture().find((row) => row.id === userId)!;
    const lic = user.licenses.find((row) => row.id === licId)!;
    if (userId === "harley" && day >= 25) lic.exclusionConfirmed = true;
    return score(lic, addDays(BACKTEST_START, day)).health;
  };
  if (healthOn("daily", "cdl", 0) !== "green") failures.push("cdl day 0 should be green");
  if (healthOn("daily", "cdl", 10) !== "yellow") failures.push("cdl day 10 should be yellow");
  if (healthOn("daily", "cdl", 100) !== "yellow") failures.push("cdl expiration day should be yellow");
  if (healthOn("daily", "cdl", 101) !== "red") failures.push("cdl day 101 should be red");
  if (healthOn("harley", "harley-lic", 25) !== "green") failures.push("screening-off exclusion must stay green");
  if (healthOn("harley", "harley-lic", 24) !== "green") failures.push("harley day 24 green");
  for (const row of sends.filter((item) => item.channel === "sms")) {
    if (row.body.length > 160) failures.push(`sms over 160 on day ${row.day}`);
    if (!row.body.includes("STOP")) failures.push(`sms missing STOP on day ${row.day}`);
    if (!row.body.includes("Baker's ProLic Alert")) failures.push("sms missing short brand");
  }
  if (sends.some((row) => row.userId === "harbor" && row.channel === "sms")) failures.push("employer got sms");
  const weeklyEmails = of("weekly", "email");
  if (weeklyEmails.some((row) => row.day >= 50 && row.kind === "digest")) failures.push("weekly digest after opt-out");
  if (!weeklyEmails.some((row) => row.kind === "alert" && row.day === 41)) failures.push("weekly user missed red alert");
  if (of("finn", "email").some((row) => row.kind === "alert")) failures.push("gray license sent an alert");

  return {
    start: BACKTEST_START,
    days: BACKTEST_DAYS,
    exclusionScreening: false,
    daily,
    sends,
    failures,
    notes: [
      "EXCLUSION_SCREENING is false. Red means expired only.",
      "A forced exclusion flag on day 25 did not change a green license.",
      "STOP on day 45 ends texts. Email unsubscribe on day 50 ends digests.",
      "Alerts fire once per change to Yellow or Red.",
    ],
  };
}
