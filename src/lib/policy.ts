import type { Health } from "./health";

export type Viewer = { id: string; role: string; organizationId: string | null };
export type MembershipView = { organizationId: string; userId: string | null; status: string };

export function canViewLicense(
  viewer: Viewer | null,
  licenseUserId: string,
  membership: MembershipView | null,
): boolean {
  if (!viewer) return false;
  if (viewer.role === "admin") return true;
  if (viewer.id === licenseUserId) return true;
  if (viewer.role !== "employer" || !viewer.organizationId || !membership) return false;
  return (
    membership.organizationId === viewer.organizationId &&
    membership.userId === licenseUserId &&
    membership.status === "consented"
  );
}

export type QuestionRow = {
  id: string;
  name: string | null;
  email: string | null;
  body: string;
  topic: string;
  status: string;
  answer: string | null;
  publishedAt: string | null;
};

export type PublicQuestion = {
  id: string;
  name: string;
  body: string;
  answer: string;
  topic: string;
  publishedAt: string | null;
};

export function toPublicQuestion(row: QuestionRow): PublicQuestion | null {
  if (row.status !== "published" || !row.answer?.trim()) return null;
  return {
    id: row.id,
    name: row.name?.trim() || "Anonymous",
    body: row.body,
    answer: row.answer.trim(),
    topic: row.topic,
    publishedAt: row.publishedAt,
  };
}

export function isHoneypotTripped(value: string | null | undefined): boolean {
  return Boolean(value && value.trim());
}

export type ChecklistInput = {
  hasName: boolean;
  hasTypes: boolean;
  inviteCount: number;
  consentCount: number;
  rosterReviewed: boolean;
  billingNoted: boolean;
  digestSet: boolean;
};

export function employerChecklist(input: ChecklistInput): { id: string; label: string; done: boolean }[] {
  return [
    { id: "name", label: "Save your company name", done: input.hasName },
    { id: "types", label: "Choose the license types you track", done: input.hasTypes },
    { id: "invite", label: "Invite at least one worker", done: input.inviteCount > 0 },
    { id: "consent", label: "A worker agrees to share licenses", done: input.consentCount > 0 },
    { id: "roster", label: "Review the roster", done: input.rosterReviewed },
    { id: "billing", label: "Pick a plan or request an invoice", done: input.billingNoted },
    { id: "digest", label: "Set the roster email schedule", done: input.digestSet },
  ];
}

export function prioritizeAndCap<T extends { priority: number }>(items: T[], cap: number): { send: T[]; hold: T[] } {
  const ordered = items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => a.item.priority - b.item.priority || a.index - b.index)
    .map((row) => row.item);
  const limit = Math.max(0, cap);
  return { send: ordered.slice(0, limit), hold: ordered.slice(limit) };
}

export function showDemoLogins(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NODE_ENV !== "production";
}

export function mvrRequest(): never {
  throw new Error("Driving records stay off. This service does not pull an MVR.");
}

const STOP = new Set(["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT"]);
const HELP = new Set(["HELP", "INFO"]);

export function classifyInboundSms(body: string): "stop" | "help" | "other" {
  const token = body.trim().toUpperCase().replace(/[.!]+$/g, "");
  if (STOP.has(token)) return "stop";
  if (HELP.has(token)) return "help";
  return "other";
}

export function normalizePhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  if (digits.length >= 8 && digits.length <= 15 && input.trim().startsWith("+")) return `+${digits}`;
  return null;
}

export function rateDecision(
  hits: number,
  resetAt: string | null,
  nowMs: number,
  limit: number,
  windowMs: number,
): { allowed: boolean; hits: number; resetAt: string } {
  const resetMs = resetAt ? Date.parse(resetAt) : 0;
  if (!resetAt || Number.isNaN(resetMs) || resetMs <= nowMs) {
    return { allowed: true, hits: 1, resetAt: new Date(nowMs + windowMs).toISOString() };
  }
  if (hits >= limit) return { allowed: false, hits, resetAt };
  return { allowed: true, hits: hits + 1, resetAt };
}

export function healthRank(health: Health): number {
  if (health === "red") return 0;
  if (health === "yellow") return 1;
  if (health === "gray") return 2;
  return 3;
}
