import { verifyStripeSignature } from "@/lib/stripe-billing";
import { getDb } from "@/db";
import { applyStripeWebhook } from "@/server/billing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const raw = await request.text();
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  const header = request.headers.get("stripe-signature");
  if (!secret || !verifyStripeSignature(raw, header, secret)) {
    return new Response("Invalid signature", { status: 400 });
  }
  const event = JSON.parse(raw) as { id?: string; type?: string; data?: { object?: Record<string, unknown> } };
  const db = await getDb();
  const result = await applyStripeWebhook(db, event);
  return Response.json({ result });
}
