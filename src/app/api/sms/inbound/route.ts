import { getDb } from "@/db";
import { applyInboundSms } from "@/server/inbound";
import { twilioReply } from "@/server/sms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const form = await request.formData();
  const db = await getDb();
  const reply = await applyInboundSms(db, String(form.get("From") ?? ""), String(form.get("Body") ?? ""));
  return new Response(twilioReply(reply), { headers: { "Content-Type": "text/xml" } });
}
