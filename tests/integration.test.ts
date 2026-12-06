import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { createMemoryDb } from "@/db";
import { organizations, outboundMessages, payments, users } from "@/db/schema";
import { deliverEmail } from "@/server/mailer";
import { applyStripeWebhook } from "@/server/billing";
import { applyInboundSms } from "@/server/inbound";

describe("database wiring", () => {
  it("records a tip and a subscription from signed webhook events without storing a card", async () => {
    const db = await createMemoryDb();
    await db.insert(organizations).values({ id: "org_1", name: "Harbor", ownerUserId: "owner", createdAt: new Date().toISOString() });
    const checkout = await applyStripeWebhook(db, {
      id: "evt_checkout",
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_1",
          mode: "subscription",
          customer: "cus_1",
          subscription: "sub_1",
          client_reference_id: "org_1",
          metadata: { orgId: "org_1", plan: "team", seats: "4", kind: "subscription" },
          amount_total: 1200,
          currency: "usd",
        },
      },
    });
    expect(checkout).toBe("applied");
    expect(await applyStripeWebhook(db, { id: "evt_checkout", type: "checkout.session.completed", data: { object: {} } })).toBe("duplicate");
    await applyStripeWebhook(db, {
      id: "evt_invoice",
      type: "invoice.paid",
      data: { object: { id: "in_1", customer: "cus_1", subscription: "sub_1", amount_paid: 1200, currency: "usd", status: "paid" } },
    });
    await applyStripeWebhook(db, {
      id: "evt_tip",
      type: "checkout.session.completed",
      data: { object: { id: "cs_tip", mode: "payment", payment_intent: "pi_1", amount_total: 500, currency: "usd", metadata: { kind: "tip", userId: "u1" } } },
    });
    await applyStripeWebhook(db, {
      id: "evt_sub",
      type: "customer.subscription.updated",
      data: { object: { id: "sub_1", customer: "cus_1", status: "active", metadata: { orgId: "org_1", plan: "team" }, items: { data: [{ quantity: 6, price: { unit_amount: 300 } }] } } },
    });
    const [org] = await db.select().from(organizations);
    expect(org.subscriptionStatus).toBe("active");
    expect(org.seats).toBe(6);
    expect(org.planId).toBe("team");
    const money = await db.select().from(payments);
    expect(money.map((row) => row.kind).sort()).toEqual(["subscription", "tip"]);
    expect(JSON.stringify(money)).not.toMatch(/cvc|card_number/i);
    await applyStripeWebhook(db, { id: "evt_del", type: "customer.subscription.deleted", data: { object: { id: "sub_1", customer: "cus_1", status: "canceled", metadata: { orgId: "org_1" } } } });
    const [after] = await db.select().from(organizations);
    expect(after.subscriptionStatus).toBe("canceled");
  });

  it("queues email when no provider is set and records STOP", async () => {
    const db = await createMemoryDb();
    const result = await deliverEmail(db, { to: "a@example.com", subject: "Hello", text: "Body", kind: "welcome" }, {});
    expect(result.status).toBe("queued");
    const [row] = await db.select().from(outboundMessages);
    expect(row.status).toBe("queued");
    await db.insert(users).values({
      id: "u1",
      email: "a@example.com",
      passwordHash: "x",
      name: "A",
      role: "individual",
      status: "active",
      phone: "+18635550199",
      smsOptIn: true,
      unsubscribeToken: "tok",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    const reply = await applyInboundSms(db, "+18635550199", "STOP");
    expect(reply.toLowerCase()).toContain("opted out");
    const [user] = await db.select().from(users).where(eq(users.id, "u1"));
    expect(user.smsStop).toBe(true);
  });
});
