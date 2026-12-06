import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { isSmsEnabled } from "@/config";

export type SmsMessage = { to: string; body: string };

export interface SmsProvider {
  readonly name: string;
  send(message: SmsMessage): Promise<{ id: string }>;
}

export function createSmsProvider(env: NodeJS.ProcessEnv = process.env, fetchImpl: typeof fetch = fetch): SmsProvider {
  if (!isSmsEnabled(env)) return new DisabledSmsProvider();
  if (env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_FROM) {
    return new TwilioSmsProvider(env, fetchImpl);
  }
  return new ConsoleSmsProvider();
}

class DisabledSmsProvider implements SmsProvider {
  readonly name = "disabled";
  async send(): Promise<{ id: string }> {
    throw new Error("SMS is disabled");
  }
}

class ConsoleSmsProvider implements SmsProvider {
  readonly name = "console";
  async send(message: SmsMessage): Promise<{ id: string }> {
    const dir = path.join(process.cwd(), "data", "sms");
    mkdirSync(dir, { recursive: true });
    const id = crypto.randomUUID();
    writeFileSync(path.join(dir, `${Date.now()}-${id}.json`), JSON.stringify({ ...message, id }, null, 2));
    console.info(`[sms] to=${message.to} ${message.body}`);
    return { id };
  }
}

export class TwilioSmsProvider implements SmsProvider {
  readonly name = "twilio";
  constructor(
    private readonly env: NodeJS.ProcessEnv,
    private readonly fetchImpl: typeof fetch,
  ) {}
  async send(message: SmsMessage): Promise<{ id: string }> {
    const sid = this.env.TWILIO_ACCOUNT_SID!;
    const token = this.env.TWILIO_AUTH_TOKEN!;
    const from = this.env.TWILIO_FROM!;
    const body = new URLSearchParams({ To: message.to, From: from, Body: message.body });
    const response = await this.fetchImpl(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    });
    if (!response.ok) throw new Error(`Twilio returned ${response.status}`);
    const json = (await response.json()) as { sid?: string };
    return { id: json.sid || "twilio" };
  }
}

export function twilioReply(body: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escapeXml(body)}</Message></Response>`;
}

function escapeXml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
