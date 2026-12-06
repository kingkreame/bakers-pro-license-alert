import { exclusionScreeningEnabled } from "@/config";
import type { AppDb } from "@/db";
import { findLookup, licenseTypeName } from "@/content/catalog";
import { computeHealth, daysLeftLabel, type Health } from "@/lib/health";
import { todayISO } from "@/lib/dates";
import { docsForLicense, latestVerification, licensesForUser } from "./store";

export type LicenseView = {
  id: string;
  type: string;
  typeName: string;
  state: string;
  number: string;
  issuedOn: string | null;
  expiresOn: string | null;
  health: Health;
  daysLabel: string;
  reason: string;
  nextStep: string;
  lookupUrl: string | null;
  lookupName: string | null;
  hasFile: boolean;
  pendingFile: boolean;
};

export async function viewsForUser(db: AppDb, userId: string, today = todayISO()): Promise<LicenseView[]> {
  const screening = exclusionScreeningEnabled();
  const rows = await licensesForUser(db, userId);
  const views: LicenseView[] = [];
  for (const license of rows) {
    const docs = await docsForLicense(db, license.id);
    const latest = await latestVerification(db, license.id);
    const result = computeHealth({
      expiresOn: license.expiresOn,
      today,
      hasAcceptedDocument: docs.some((doc) => doc.reviewStatus === "accepted"),
      hasPendingDocument: docs.some((doc) => doc.reviewStatus === "pending"),
      needsReview: license.needsReview,
      exclusionConfirmed: screening && license.exclusionFlag && license.exclusionOverride !== "cleared",
      exclusionPossible: screening && license.possibleExclusion && license.exclusionOverride !== "cleared",
      exclusionScreening: screening,
      lastVerifiedOn: latest?.verifiedAt?.slice(0, 10) ?? license.lastVerifiedAt,
      verificationResult: latest?.result ?? null,
    });
    const lookup = findLookup(license.type, license.state);
    views.push({
      id: license.id,
      type: license.type,
      typeName: licenseTypeName(license.type),
      state: license.state,
      number: license.licenseNumber ?? "",
      issuedOn: license.issuedOn,
      expiresOn: license.expiresOn,
      health: result.health,
      daysLabel: daysLeftLabel(result.daysLeft),
      reason: result.reason,
      nextStep: result.nextStep,
      lookupUrl: lookup?.url || null,
      lookupName: lookup?.name ?? null,
      hasFile: docs.length > 0,
      pendingFile: docs.some((doc) => doc.reviewStatus === "pending"),
    });
  }
  return views;
}
