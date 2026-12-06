import { eq } from "drizzle-orm";
import type { AppDb } from "@/db";
import { organizations, payments, stripeEvents } from "@/db/schema";
import { applyStripeEvent, type BillingStore } from "@/lib/stripe-billing";
import { nid, nowIso, orgById } from "./store";

export async function applyStripeWebhook(db: AppDb, event: { id?: string; type?: string; data?: { object?: Record<string, unknown> } }) {
  return applyStripeEvent(await billingStore(db), event);
}

async function billingStore(db: AppDb): Promise<BillingStore> {
  return {
    async hasEvent(id) {
      const [row] = await db.select().from(stripeEvents).where(eq(stripeEvents.id, id)).limit(1);
      return Boolean(row);
    },
    async saveEvent(id, type) {
      await db.insert(stripeEvents).values({ id, type, receivedAt: nowIso() });
    },
    async findOrg(id) {
      const org = await orgById(db, id);
      return org ? { id: org.id } : null;
    },
    async findOrgByCustomer(customerId) {
      const [org] = await db.select().from(organizations).where(eq(organizations.stripeCustomerId, customerId)).limit(1);
      return org ? { id: org.id } : null;
    },
    async findOrgBySubscription(subscriptionId) {
      const [org] = await db.select().from(organizations).where(eq(organizations.stripeSubscriptionId, subscriptionId)).limit(1);
      return org ? { id: org.id } : null;
    },
    async patchOrg(id, patch) {
      await db.update(organizations).set({
        planId: patch.planId,
        seats: patch.seats,
        subscriptionStatus: patch.subscriptionStatus,
        stripeCustomerId: patch.stripeCustomerId,
        stripeSubscriptionId: patch.stripeSubscriptionId,
      }).where(eq(organizations.id, id));
    },
    async hasPayment(stripeId) {
      const [row] = await db.select().from(payments).where(eq(payments.stripeId, stripeId)).limit(1);
      return Boolean(row);
    },
    async addPayment(payment) {
      await db.insert(payments).values({ id: nid(), ...payment, createdAt: nowIso() });
    },
  };
}
