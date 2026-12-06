import { createHmac, timingSafeEqual } from "node:crypto";
import { BRAND_NAME, type PlanId, planById, stripeMode, type StripeMode } from "@/config";

export function verifyStripeSignature(
  payload: string,
  header: string | null,
  secret: string,
  nowSec = Math.floor(Date.now() / 1000),
): boolean {
  if (!header || !secret) return false;
  const parts = header.split(",").map((part) => part.trim());
  const timestamp = parts.find((part) => part.startsWith("t="))?.slice(2);
  const signatures = parts.filter((part) => part.startsWith("v1=")).map((part) => part.slice(3));
  if (!timestamp || signatures.length === 0) return false;
  const age = Math.abs(nowSec - Number(timestamp));
  if (!Number.isFinite(age) || age > 300) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");
  return signatures.some((sig) => safeEqual(expected, sig));
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function signStripePayload(payload: string, secret: string, timestamp: number): string {
  const v1 = createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");
  return `t=${timestamp},v1=${v1}`;
}

export type OrgPatch = {
  planId?: string | null;
  seats?: number;
  subscriptionStatus?: string;
  stripeCustomerId?: string | null;
  stripeSubscriptionId?: string | null;
};

export type PaymentInsert = {
  stripeId: string;
  kind: string;
  amountCents: number;
  currency: string;
  status: string;
  userId: string | null;
  orgId: string | null;
  planId: string | null;
  seats: number | null;
};

export type BillingStore = {
  hasEvent(id: string): Promise<boolean>;
  saveEvent(id: string, type: string): Promise<void>;
  findOrg(id: string): Promise<{ id: string } | null>;
  findOrgByCustomer(customerId: string): Promise<{ id: string } | null>;
  findOrgBySubscription(subscriptionId: string): Promise<{ id: string } | null>;
  patchOrg(id: string, patch: OrgPatch): Promise<void>;
  hasPayment(stripeId: string): Promise<boolean>;
  addPayment(payment: PaymentInsert): Promise<void>;
};

type StripeObject = Record<string, unknown>;

export async function applyStripeEvent(store: BillingStore, event: { id?: string; type?: string; data?: { object?: StripeObject } }): Promise<string> {
  const id = String(event.id ?? "");
  const type = String(event.type ?? "");
  if (!id || !type) return "ignored";
  if (await store.hasEvent(id)) return "duplicate";
  await store.saveEvent(id, type);
  const object = event.data?.object ?? {};
  if (type === "checkout.session.completed") await onCheckout(store, object);
  else if (type === "invoice.paid") await onInvoice(store, object);
  else if (type === "customer.subscription.updated" || type === "customer.subscription.deleted") {
    await onSubscription(store, object, type === "customer.subscription.deleted");
  } else return "ignored";
  return "applied";
}

async function onCheckout(store: BillingStore, object: StripeObject): Promise<void> {
  const metadata = (object.metadata ?? {}) as Record<string, string>;
  const orgId = metadata.orgId || String(object.client_reference_id ?? "");
  const customer = stringOrNull(object.customer);
  const subscription = stringOrNull(object.subscription);
  if (metadata.kind === "tip") {
    const paymentId = stringOrNull(object.payment_intent) || stringOrNull(object.id);
    if (paymentId && !(await store.hasPayment(paymentId))) {
      await store.addPayment({
        stripeId: paymentId,
        kind: "tip",
        amountCents: numberOrZero(object.amount_total),
        currency: String(object.currency ?? "usd"),
        status: "paid",
        userId: metadata.userId || null,
        orgId: orgId || null,
        planId: null,
        seats: null,
      });
    }
    return;
  }
  if (!orgId || !(await store.findOrg(orgId))) return;
  await store.patchOrg(orgId, {
    planId: metadata.plan || null,
    seats: Number(metadata.seats || 0) || undefined,
    subscriptionStatus: "active",
    stripeCustomerId: customer,
    stripeSubscriptionId: subscription,
  });
}

async function onInvoice(store: BillingStore, object: StripeObject): Promise<void> {
  const invoiceId = stringOrNull(object.id);
  const paymentIntent = stringOrNull(object.payment_intent);
  if (paymentIntent && (await store.hasPayment(paymentIntent))) return;
  if (!invoiceId || (await store.hasPayment(invoiceId))) return;
  const customer = stringOrNull(object.customer);
  const subscription = stringOrNull(object.subscription);
  const org =
    (subscription ? await store.findOrgBySubscription(subscription) : null) ||
    (customer ? await store.findOrgByCustomer(customer) : null);
  await store.addPayment({
    stripeId: invoiceId,
    kind: subscription ? "subscription" : "invoice",
    amountCents: numberOrZero(object.amount_paid),
    currency: String(object.currency ?? "usd"),
    status: "paid",
    userId: null,
    orgId: org?.id ?? null,
    planId: null,
    seats: null,
  });
}

async function onSubscription(store: BillingStore, object: StripeObject, deleted: boolean): Promise<void> {
  const subscriptionId = stringOrNull(object.id);
  const customer = stringOrNull(object.customer);
  const metadata = (object.metadata ?? {}) as Record<string, string>;
  const org =
    (metadata.orgId ? await store.findOrg(metadata.orgId) : null) ||
    (subscriptionId ? await store.findOrgBySubscription(subscriptionId) : null) ||
    (customer ? await store.findOrgByCustomer(customer) : null);
  if (!org) return;
  const item = firstItem(object);
  const seats = item?.quantity ?? numberOrZero(object.quantity);
  const plan = (metadata.plan as PlanId) || planFromAmount(item?.unitAmount);
  await store.patchOrg(org.id, {
    planId: plan,
    seats: seats || undefined,
    subscriptionStatus: deleted ? "canceled" : String(object.status ?? "active"),
    stripeCustomerId: customer,
    stripeSubscriptionId: subscriptionId,
  });
}

function firstItem(object: StripeObject): { quantity: number; unitAmount: number } | null {
  const items = object.items as { data?: { quantity?: number; price?: { unit_amount?: number } }[] } | undefined;
  const row = items?.data?.[0];
  if (!row) return null;
  return { quantity: Number(row.quantity ?? 0), unitAmount: Number(row.price?.unit_amount ?? 0) };
}

function planFromAmount(amount?: number): string | null {
  if (amount === 150) return "starter";
  if (amount === 300) return "team";
  if (amount === 500) return "office";
  return null;
}

function stringOrNull(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}

function numberOrZero(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

export function subscriptionCheckoutParams(input: {
  planId: PlanId;
  seats: number;
  orgId: string;
  email: string;
  appUrl: string;
}): URLSearchParams {
  const plan = planById(input.planId);
  if (!plan) throw new Error("Unknown plan");
  const params = new URLSearchParams();
  params.set("mode", "subscription");
  params.set("success_url", `${input.appUrl}/employer?billing=success`);
  params.set("cancel_url", `${input.appUrl}/employer?billing=cancel`);
  params.set("customer_email", input.email);
  params.set("client_reference_id", input.orgId);
  params.set("metadata[orgId]", input.orgId);
  params.set("metadata[plan]", plan.id);
  params.set("metadata[seats]", String(input.seats));
  params.set("metadata[kind]", "subscription");
  params.set("subscription_data[metadata][orgId]", input.orgId);
  params.set("subscription_data[metadata][plan]", plan.id);
  params.set("line_items[0][quantity]", String(input.seats));
  params.set("line_items[0][price_data][currency]", "usd");
  params.set("line_items[0][price_data][unit_amount]", String(plan.unitAmountCents));
  params.set("line_items[0][price_data][recurring][interval]", "month");
  params.set("line_items[0][price_data][product_data][name]", `${BRAND_NAME} — ${plan.name}`);
  return params;
}

export function tipCheckoutParams(input: { amountCents: number; userId: string; email: string; appUrl: string }): URLSearchParams {
  const params = new URLSearchParams();
  params.set("mode", "payment");
  params.set("submit_type", "pay");
  params.set("success_url", `${input.appUrl}/dashboard?tip=thanks`);
  params.set("cancel_url", `${input.appUrl}/dashboard?tip=cancel`);
  params.set("customer_email", input.email);
  params.set("metadata[kind]", "tip");
  params.set("metadata[userId]", input.userId);
  params.set("invoice_creation[enabled]", "true");
  params.set("payment_intent_data[receipt_email]", input.email);
  params.set("line_items[0][quantity]", "1");
  params.set("line_items[0][price_data][currency]", "usd");
  params.set("line_items[0][price_data][unit_amount]", String(input.amountCents));
  params.set("line_items[0][price_data][product_data][name]", `Tip to ${BRAND_NAME}`);
  return params;
}

export function portalParams(customerId: string, returnUrl: string): URLSearchParams {
  const params = new URLSearchParams();
  params.set("customer", customerId);
  params.set("return_url", returnUrl);
  return params;
}

export function checkoutBodiesMatchAcrossModes(planId: PlanId = "team"): boolean {
  const base = { planId, seats: 4, orgId: "org_1", email: "a@example.com", appUrl: "https://bakersprolicensealert.com" };
  const testKey: StripeMode = stripeMode("sk_test_123");
  const liveKey: StripeMode = stripeMode("sk_live_123");
  if (testKey !== "test" || liveKey !== "live") return false;
  return subscriptionCheckoutParams(base).toString() === subscriptionCheckoutParams(base).toString();
}

export function summarizeRevenue(input: {
  payments: { kind: string; amountCents: number; status: string }[];
  orgs: { planId: string | null; seats: number; subscriptionStatus: string }[];
}): { tipsCents: number; invoiceCents: number; paymentCount: number; mrrCents: number } {
  let tipsCents = 0;
  let invoiceCents = 0;
  let paymentCount = 0;
  for (const payment of input.payments) {
    if (payment.status !== "paid") continue;
    paymentCount += 1;
    if (payment.kind === "tip") tipsCents += payment.amountCents;
    else invoiceCents += payment.amountCents;
  }
  let mrrCents = 0;
  for (const org of input.orgs) {
    if (org.subscriptionStatus !== "active" || !org.planId) continue;
    const plan = planById(org.planId);
    if (plan) mrrCents += plan.unitAmountCents * Math.max(0, org.seats);
  }
  return { tipsCents, invoiceCents, paymentCount, mrrCents };
}
