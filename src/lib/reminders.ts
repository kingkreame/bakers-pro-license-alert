import { REMINDER_OFFSETS } from "@/config";
import { addDays } from "./dates";

export type ReminderPlan = {
  kind: number;
  scheduledFor: string;
  status: "scheduled" | "skip";
};

export function parseReminderDays(value: string | null | undefined): number[] {
  const allowed = new Set<number>(REMINDER_OFFSETS);
  const picked = (value ?? "")
    .split(",")
    .map((part) => Number(part.trim()))
    .filter((n) => allowed.has(n));
  const unique = [...new Set(picked)];
  return unique.length ? unique.sort((a, b) => b - a) : [...REMINDER_OFFSETS];
}

export function planReminders(expiresOn: string, offsets: number[], today: string): ReminderPlan[] {
  return offsets.map((kind) => {
    const scheduledFor = addDays(expiresOn, -kind);
    return { kind, scheduledFor, status: scheduledFor < today ? "skip" : "scheduled" };
  });
}

export function firstReminderDate(expiresOn: string, offsets: number[], today: string): string | null {
  const future = planReminders(expiresOn, offsets, today)
    .filter((row) => row.status === "scheduled")
    .map((row) => row.scheduledFor)
    .sort();
  return future[0] ?? null;
}

export type DueReminder = { id: string; kind: number; scheduledFor: string; sentAt: string | null; skippedAt: string | null };

/** Send the closest due reminder and skip older unsent ones so a late job does not stack old notes. */
export function selectRemindersToSend(reminders: DueReminder[], today: string): { send: DueReminder | null; skip: DueReminder[] } {
  const open = reminders.filter((row) => !row.sentAt && !row.skippedAt && row.scheduledFor <= today);
  if (!open.length) return { send: null, skip: [] };
  const ordered = [...open].sort((a, b) => (a.scheduledFor < b.scheduledFor ? 1 : -1));
  return { send: ordered[0], skip: ordered.slice(1) };
}
