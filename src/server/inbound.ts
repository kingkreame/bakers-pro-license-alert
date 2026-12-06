import { eq } from "drizzle-orm";
import type { AppDb } from "@/db";
import { users } from "@/db/schema";
import { inboundReply } from "@/lib/messages";
import { classifyInboundSms, normalizePhone } from "@/lib/policy";
import { audit, nowIso } from "./store";

export async function applyInboundSms(db: AppDb, fromRaw: string, body: string): Promise<string> {
  const from = normalizePhone(fromRaw);
  const kind = classifyInboundSms(body);
  if (from && kind === "stop") {
    await db.update(users).set({ smsStop: true, smsOptIn: false, updatedAt: nowIso() }).where(eq(users.phone, from));
    await audit(db, { action: "sms.stop", metadata: from });
  }
  if (from && kind === "help") await audit(db, { action: "sms.help", metadata: from });
  return inboundReply(kind);
}
