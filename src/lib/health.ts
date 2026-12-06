import { diffDays, isIsoDate } from "./dates";

export type Health = "green" | "yellow" | "red" | "gray";

export type HealthInput = {
  expiresOn: string | null;
  today: string;
  hasAcceptedDocument: boolean;
  hasPendingDocument: boolean;
  needsReview: boolean;
  exclusionConfirmed: boolean;
  exclusionPossible: boolean;
  /** When false (the launch default), exclusion flags do not change the color. Red means expired only. */
  exclusionScreening?: boolean;
  lastVerifiedOn: string | null;
  verificationResult: string | null;
};

export type HealthResult = {
  health: Health;
  daysLeft: number | null;
  reason: string;
  nextStep: string;
};

const BAD_RESULTS = new Set(["mismatch", "not_found", "unable"]);

export function daysLeftLabel(days: number | null): string {
  if (days === null) return "No date on file";
  if (days === 0) return "Expires today";
  if (days > 0) return `${days} ${days === 1 ? "day" : "days"} left`;
  const n = Math.abs(days);
  return n === 1 ? "Expired 1 day ago" : `Expired ${n} days ago`;
}

/**
 * Launch colors (exclusion screening off):
 * Green: more than 90 days left, card reviewed, official check recorded in the last year.
 * Yellow: 90 days or fewer, or the card is missing or not reviewed.
 * Red: expired only.
 * Gray: a person needs to check (no date, flagged for review, or the last check failed).
 * Exclusion flags change color only when exclusionScreening is true.
 */
export function computeHealth(input: HealthInput): HealthResult {
  const days =
    input.expiresOn && isIsoDate(input.expiresOn) ? diffDays(input.today, input.expiresOn) : null;
  const screening = input.exclusionScreening === true;

  if (screening && input.exclusionConfirmed) {
    return {
      health: "red",
      daysLeft: days,
      reason: "Flagged on an exclusion list.",
      nextStep: "Open the official exclusion list and confirm the match. Contact us if it is not you.",
    };
  }
  if (days !== null && days < 0) {
    return {
      health: "red",
      daysLeft: days,
      reason: "This license is expired.",
      nextStep: "Renew it with the agency that issued it. We cannot renew it for you.",
    };
  }
  if (days === null) {
    return {
      health: "gray",
      daysLeft: null,
      reason: "No expiration date is on file.",
      nextStep: "Add the expiration date, or upload a photo of the card.",
    };
  }
  if (input.needsReview) {
    return {
      health: "gray",
      daysLeft: days,
      reason: "A person needs to check this license.",
      nextStep: "Wait for review, or open the official lookup and record that you checked it.",
    };
  }
  if (screening && input.exclusionPossible) {
    return {
      health: "gray",
      daysLeft: days,
      reason: "Possible exclusion-list match. A name match alone is not enough to confirm it.",
      nextStep: "Compare the official OIG or SAM.gov record. Our team can confirm or clear the flag.",
    };
  }
  if (input.verificationResult && BAD_RESULTS.has(input.verificationResult)) {
    return {
      health: "gray",
      daysLeft: days,
      reason: "The last check could not confirm this license.",
      nextStep: "Open the official lookup and try the check again.",
    };
  }
  if (!input.hasAcceptedDocument) {
    const unverified = input.hasPendingDocument;
    return {
      health: "yellow",
      daysLeft: days,
      reason: unverified ? "The card upload has not been reviewed yet." : "No card photo or PDF is on file.",
      nextStep: unverified
        ? "Our team still needs to review the upload."
        : "Upload a photo or PDF of the card.",
    };
  }
  if (days <= 90) {
    return {
      health: "yellow",
      daysLeft: days,
      reason: days === 0 ? "This license expires today." : "This license expires in 90 days or fewer.",
      nextStep: "Start the renewal with the issuing agency. We will keep emailing you.",
    };
  }
  const verifiedAge =
    input.lastVerifiedOn && isIsoDate(input.lastVerifiedOn)
      ? diffDays(input.lastVerifiedOn, input.today)
      : null;
  if (verifiedAge === null || verifiedAge > 365) {
    return {
      health: "gray",
      daysLeft: days,
      reason:
        verifiedAge === null
          ? "Nobody has recorded an official check yet."
          : "The last official check is more than a year old.",
      nextStep: "Open the official lookup, then record the date you checked it.",
    };
  }
  return {
    health: "green",
    daysLeft: days,
    reason: "Valid, with more than 90 days left.",
    nextStep: "No action needed today. Keep the card photo current.",
  };
}

export function shouldAlert(previous: Health | null, next: Health): boolean {
  if (next !== "yellow" && next !== "red") return false;
  return previous !== next;
}
