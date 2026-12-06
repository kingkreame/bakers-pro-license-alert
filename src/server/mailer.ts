import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { emailTransport } from "@/config";
import { outboundMessages } from "@/db/schema";
import type { AppDb } from "@/db";
import { eq } from "drizzle-orm";

export type OutboundEmail = {
  userId?: string | null;
  to: string;
  subject: string;
  text: string;
  kind: string;
  unsubscribeUrl?: string;
};

export async function deliverEmail(db: AppDb, message: OutboundEmail, env: NodeJS.ProcessEnv = process.env): Promise<{ status: "sent" | "queued"; error?: string }> {
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  await db.insert(outboundMessages).values({
    id,
    channel: "email",
    userId: message.userId ?? null,
    toAddress: message.to,
    subject: message.subject,
    body: message.text,
    kind: message.kind,
    status: "queued",
    createdAt,
  });
  writeOutbox(message);
  const mode = emailTransport(env);
  if (mode === "queue") return { status: "queued" };
  try {
    if (mode === "resend") await sendResend(message, env);
    else await sendSmtp(message, env);
    await db.update(outboundMessages).set({ status: "sent", sentAt: new Date().toISOString(), error: null }).where(eq(outboundMessages.id, id));
    return { status: "sent" };
  } catch (error) {
    const note = error instanceof Error ? error.message : "send failed";
    await db.update(outboundMessages).set({ status: "queued", error: note }).where(eq(outboundMessages.id, id));
    return { status: "queued", error: note };
  }
}

export async function flushQueued(db: AppDb, env: NodeJS.ProcessEnv = process.env): Promise<{ sent: number; left: number }> {
  if (emailTransport(env) === "queue") {
    const left = await db.select().from(outboundMessages).where(eq(outboundMessages.status, "queued"));
    return { sent: 0, left: left.length };
  }
  const rows = await db.select().from(outboundMessages).where(eq(outboundMessages.status, "queued"));
  let sent = 0;
  for (const row of rows) {
    if (row.channel !== "email") continue;
    try {
      const message = { to: row.toAddress, subject: row.subject ?? BRAND_FALLBACK, text: row.body, kind: row.kind };
      if (emailTransport(env) === "resend") await sendResend(message, env);
      else await sendSmtp(message, env);
      await db.update(outboundMessages).set({ status: "sent", sentAt: new Date().toISOString(), error: null }).where(eq(outboundMessages.id, row.id));
      sent += 1;
    } catch (error) {
      const note = error instanceof Error ? error.message : "send failed";
      await db.update(outboundMessages).set({ error: note }).where(eq(outboundMessages.id, row.id));
    }
  }
  const left = await db.select().from(outboundMessages).where(eq(outboundMessages.status, "queued"));
  return { sent, left: left.length };
}

const BRAND_FALLBACK = "License alert";

async function sendResend(message: { to: string; subject: string; text: string }, env: NodeJS.ProcessEnv): Promise<void> {
  const from = env.EMAIL_FROM?.trim();
  if (!from) throw new Error("EMAIL_FROM is required for Resend");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from, to: message.to, subject: message.subject, text: message.text }),
  });
  if (!response.ok) throw new Error(`Resend returned ${response.status}`);
}

async function sendSmtp(message: { to: string; subject: string; text: string }, env: NodeJS.ProcessEnv): Promise<void> {
  const nodemailer = await import("nodemailer");
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: Number(env.SMTP_PORT || 587),
    secure: env.SMTP_SECURE === "true",
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  });
  await transport.sendMail({
    from: env.EMAIL_FROM || env.SMTP_USER,
    to: message.to,
    subject: message.subject,
    text: message.text,
  });
}

function writeOutbox(message: OutboundEmail): void {
  if (process.env.NODE_ENV === "production" && process.env.OUTBOX !== "true") return;
  try {
    const dir = path.join(process.cwd(), "data", "outbox");
    mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${Date.now()}-${Math.random().toString(16).slice(2)}.json`);
    writeFileSync(file, JSON.stringify({ ...message, at: new Date().toISOString() }, null, 2));
  } catch {
    // The database row is the source of truth. A file outbox is only a local aid.
  }
}
