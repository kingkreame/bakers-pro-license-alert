import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { closeDb, getDb } from "../src/db";
import {
  documents,
  helpRequests,
  invoiceRequests,
  careCases,
  licenses,
  memberships,
  organizations,
  outboundMessages,
  questions,
  users,
  verificationEvents,
} from "../src/db/schema";
import { addDays, todayISO } from "../src/lib/dates";

const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

export async function seedDemo(): Promise<void> {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEV_SEED !== "true") {
    console.log("Seed skipped in production.");
    return;
  }
  const db = await getDb();
  const [existing] = await db.select().from(users).where(eq(users.email, "rodric@example.com")).limit(1);
  if (existing) {
    const [care] = await db.select().from(careCases).limit(1);
    if (!care) {
      const today = todayISO();
      const stamp = new Date().toISOString();
      await db.insert(careCases).values([
        { id: "care_emt", licenseId: "lic_emt", userId: "usr_c", kind: "red", openedAt: stamp, redAt: `${today}T12:00:00.000Z`, updatedAt: stamp, status: "open", notes: "Expired EMT card. Call the worker." },
        { id: "care_guard", licenseId: "lic_guard", userId: "usr_c", kind: "gray", openedAt: stamp, updatedAt: stamp, status: "open", notes: "No expiration date on the guard card." },
      ]);
    }
    console.log("Demo data already present.");
    return;
  }
  const today = todayISO();
  const stamp = new Date().toISOString();
  const adminPass = bcrypt.hashSync("Rodric-admin-2026", 10);
  const employerPass = bcrypt.hashSync("Employer-demo-2026", 10);
  const workerPass = bcrypt.hashSync("Worker-demo-2026", 10);
  const orgId = "org_harbor";
  const rows = [
    user("usr_rodric", "rodric@example.com", adminPass, "Rodric", "admin", "FL", "active", null, true),
    user("usr_employer", "employer@example.com", employerPass, "Harbor Staffing Owner", "employer", "FL", "active", orgId, true),
    user("usr_a", "worker.a@example.com", workerPass, "CDL Driver Demo", "individual", "FL", "active", null, true),
    user("usr_b", "worker.b@example.com", workerPass, "CNA Demo", "individual", "FL", "active", null, true),
    user("usr_c", "worker.c@example.com", workerPass, "EMT Demo", "individual", "FL", "active", null, true),
    user("usr_d", "worker.d@example.com", workerPass, "Electrician Demo", "individual", "FL", "active", null, true),
    user("usr_new", "newbie@example.com", workerPass, "New Applicant Demo", "individual", "FL", "active", null, false),
    user("usr_pending", "pending@example.com", workerPass, "Pending Applicant", "individual", "FL", "pending", null, false),
  ];
  rows[6].onboardingStep = 1;
  await db.insert(users).values(rows);
  await db.insert(organizations).values({
    id: orgId,
    name: "Harbor Staffing",
    ownerUserId: "usr_employer",
    licenseTypes: "cdl,cna,emt",
    checklistJson: JSON.stringify({ rosterReviewed: false, billingNoted: false, digestSet: false }),
    planId: null,
    seats: 0,
    subscriptionStatus: "none",
    createdAt: stamp,
  });
  await db.insert(memberships).values([
    member("mem_a", "usr_a", "worker.a@example.com", "CDL Driver Demo", "consented"),
    member("mem_b", "usr_b", "worker.b@example.com", "CNA Demo", "consented"),
    member("mem_c", "usr_c", "worker.c@example.com", "EMT Demo", "consented"),
  ]);
  await db.insert(licenses).values([
    license("lic_cdl", "usr_a", "cdl", addDays(today, 200), false, addDays(today, -30)),
    license("lic_cna", "usr_b", "cna", addDays(today, 40), false, addDays(today, -10)),
    license("lic_emt", "usr_c", "emt", addDays(today, -15), false, addDays(today, -20)),
    license("lic_guard", "usr_c", "security", null, true, null),
    license("lic_el", "usr_d", "electrician", addDays(today, 120), true, null),
    license("lic_barber", "usr_d", "barber", addDays(today, 400), false, addDays(today, -10)),
  ]);
  await db.insert(documents).values([
    doc("doc_cdl", "lic_cdl", "usr_a", "accepted"),
    doc("doc_emt", "lic_emt", "usr_c", "accepted"),
    doc("doc_el", "lic_el", "usr_d", "pending"),
    doc("doc_barber", "lic_barber", "usr_d", "accepted"),
  ]);
  await db.update(licenses).set({ redSince: `${today}T12:00:00.000Z` }).where(eq(licenses.id, "lic_emt"));
  await db.insert(careCases).values([
    {
      id: "care_emt",
      licenseId: "lic_emt",
      userId: "usr_c",
      kind: "red",
      openedAt: stamp,
      redAt: `${today}T12:00:00.000Z`,
      updatedAt: stamp,
      status: "open",
      notes: "Expired EMT card. Call the worker.",
    },
    {
      id: "care_guard",
      licenseId: "lic_guard",
      userId: "usr_c",
      kind: "gray",
      openedAt: stamp,
      updatedAt: stamp,
      status: "open",
      notes: "No expiration date on the guard card.",
    },
  ]);
  await db.insert(verificationEvents).values([
    check("lic_cdl", addDays(today, -30)),
    check("lic_cna", addDays(today, -10)),
    check("lic_emt", addDays(today, -20)),
    check("lic_barber", addDays(today, -10)),
  ]);
  const published = [
    ["q1", "cdl", "When will you remind me about my CDL?", "We email you 90, 60, 30, and 7 days before the date you enter, and on that day. You can turn any of those off."],
    ["q2", "cdl", "Do you pull my driving record?", "No. We never pull driving records. You can open your state site yourself."],
    ["q3", "cna_nursing", "How do I check a CNA certificate?", "Open the Verify now link for your state and look it up yourself. Then record the date you checked."],
    ["q4", "cna_nursing", "What is Nursys?", "Nursys is a public nurse lookup. We link to it. We do not sign in or search it for you."],
    ["q5", "trades", "Where do I look up an electrician license?", "Use the official link on your license card, often the state licensing board. In Florida that is DBPR."],
    ["q6", "trades", "Can I keep a photo of my card here?", "Yes. Upload a JPG, PNG, WEBP, or PDF under 4 MB. It stays private."],
    ["q7", "employers", "How do I add workers?", "Invite them by email or CSV. They must agree before you see their licenses."],
    ["q8", "employers", "Can I see someone who said no?", "No. If they decline or have not answered, you only see the invite, not the license."],
    ["q9", "pricing", "What does this cost?", "Workers are free and can leave a tip. Employers choose $1.50, $3, or $5 per worker each month."],
    ["q10", "privacy", "Do you sell my information?", "No. We do not sell your data. You can download it or delete your account."],
  ] as const;
  await db.insert(questions).values(
    published.map(([id, topic, body, answer]) => ({
      id,
      name: "Demo visitor",
      email: null,
      body,
      topic,
      status: "published",
      answer,
      answeredBy: "usr_rodric",
      createdAt: stamp,
      publishedAt: stamp,
    })),
  );
  await db.insert(questions).values({
    id: "q_pending",
    name: "A visitor",
    email: "pending-secret@example.com",
    body: "How fast do you answer a new question?",
    topic: "privacy",
    status: "pending",
    createdAt: stamp,
  });
  await db.insert(helpRequests).values({
    id: "help_1",
    name: "Setup demo",
    email: "setup-demo@example.com",
    phone: "(863) 555-0100",
    message: "Please help me add three licenses.",
    kind: "setup_help",
    createdAt: stamp,
  });
  await db.insert(invoiceRequests).values({
    id: "inv_1",
    organizationId: orgId,
    userId: "usr_employer",
    planId: "starter",
    seats: 3,
    note: "Please invoice Harbor Staffing.",
    status: "open",
    createdAt: stamp,
  });
  await db.insert(outboundMessages).values({
    id: "mail_queued",
    channel: "email",
    userId: "usr_a",
    toAddress: "worker.a@example.com",
    subject: "License health sample",
    body: "Queued because no email provider is configured.",
    kind: "digest",
    status: "queued",
    createdAt: stamp,
  });
  console.log("Demo data ready.");
}

function user(id: string, email: string, passwordHash: string, name: string, role: string, state: string, status: string, organizationId: string | null, done: boolean) {
  const stamp = new Date().toISOString();
  return {
    id,
    email,
    passwordHash,
    name,
    role,
    state,
    status,
    organizationId,
    unsubscribeToken: `token-${id}`,
    onboardingStep: done ? 5 : 1,
    onboardingJson: "{}",
    onboardingComplete: done,
    onboardingSkipped: false,
    reminderDays: "90,60,30,7,0",
    digestPreference: "daily",
    createdAt: stamp,
    updatedAt: stamp,
  };
}

function member(id: string, userId: string, email: string, name: string, status: string) {
  return {
    id,
    organizationId: "org_harbor",
    userId,
    invitedEmail: email,
    invitedName: name,
    status,
    token: `invite-${id}`,
    invitedAt: new Date().toISOString(),
    consentedAt: status === "consented" ? new Date().toISOString() : null,
  };
}

function license(id: string, userId: string, type: string, expiresOn: string | null, needsReview: boolean, verified: string | null) {
  const stamp = new Date().toISOString();
  return {
    id,
    userId,
    type,
    state: "FL",
    licenseNumber: "DEMO-100",
    expiresOn,
    needsReview,
    lastVerifiedAt: verified,
    createdAt: stamp,
    updatedAt: stamp,
  };
}

function doc(id: string, licenseId: string, userId: string, reviewStatus: string) {
  return {
    id,
    licenseId,
    userId,
    fileName: "card.png",
    mimeType: "image/png",
    sizeBytes: 70,
    dataBase64: PNG,
    reviewStatus,
    createdAt: new Date().toISOString(),
  };
}

function check(licenseId: string, verifiedAt: string) {
  return {
    id: `ver-${licenseId}`,
    licenseId,
    actorId: "usr_rodric",
    result: "verified",
    note: "Demo check.",
    source: "manual",
    verifiedAt,
  };
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("seed.ts")) {
  seedDemo()
    .then(() => closeDb())
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}
