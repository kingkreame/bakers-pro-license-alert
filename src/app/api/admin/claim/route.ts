import { eq } from "drizzle-orm";
import { z } from "zod";
import { ADMIN_CLAIM_SHA256 } from "@/config";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { sha256HexEquals } from "@/lib/crypto";
import { clientIp, hashPassword, newToken } from "@/server/auth";
import { allowRate, audit, nid, nowIso, userByEmail } from "@/server/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const emailSchema = z.string().trim().email().max(160);
const passwordSchema = z.string().min(10).max(200).regex(/[A-Za-z]/).regex(/[0-9]/);
const nameSchema = z.string().trim().min(2).max(160);

const forbidden = () => new Response("Forbidden", { status: 403 });

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return forbidden();
  }
  if (!payload || typeof payload !== "object") return forbidden();
  const body = payload as Record<string, unknown>;
  const token = typeof body.token === "string" ? body.token : "";
  const emailRaw = typeof body.email === "string" ? body.email : "";
  const password = typeof body.password === "string" ? body.password : "";
  const nameRaw = typeof body.name === "string" ? body.name : "";

  try {
    const db = await getDb();
    const ip = await clientIp();
    if (!(await allowRate(db, `admin-claim:${ip}`, 60, 15 * 60 * 1000))) {
      return new Response("Too Many Requests", { status: 429 });
    }

    const emailParsed = emailSchema.safeParse(emailRaw);
    const passwordParsed = passwordSchema.safeParse(password);
    const nameParsed = nameSchema.safeParse(nameRaw);
    const tokenOk = Boolean(token) && sha256HexEquals(token, ADMIN_CLAIM_SHA256);
    if (!tokenOk || !emailParsed.success || !passwordParsed.success || !nameParsed.success) {
      return forbidden();
    }

    const [existingAdmin] = await db.select({ id: users.id }).from(users).where(eq(users.role, "admin")).limit(1);
    if (existingAdmin) return forbidden();

    const email = emailParsed.data.toLowerCase();
    if (await userByEmail(db, email)) return forbidden();

    const createdAt = nowIso();
    const id = nid();
    await db.insert(users).values({
      id,
      email,
      passwordHash: await hashPassword(password),
      name: nameParsed.data,
      role: "admin",
      status: "active",
      unsubscribeToken: newToken(),
      onboardingStep: 1,
      onboardingJson: "{}",
      onboardingComplete: true,
      onboardingSkipped: true,
      reminderDays: "90,60,30,7,0",
      createdAt,
      updatedAt: createdAt,
    });
    await audit(db, { actorId: id, action: "admin.claim", entityType: "user", entityId: id, ip });
    return Response.json({ ok: true });
  } catch {
    return forbidden();
  }
}
