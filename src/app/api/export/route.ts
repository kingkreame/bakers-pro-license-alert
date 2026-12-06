import { getDb } from "@/db";
import { consents, licenses, memberships } from "@/db/schema";
import { eq } from "drizzle-orm";
import { currentUser } from "@/server/auth";
import { audit, docsForLicense } from "@/server/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await currentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const db = await getDb();
  const licenseRows = await db.select().from(licenses).where(eq(licenses.userId, user.id));
  const files = [];
  for (const license of licenseRows) {
    const docs = await docsForLicense(db, license.id);
    files.push(...docs.map((doc) => ({ id: doc.id, licenseId: doc.licenseId, fileName: doc.fileName, mimeType: doc.mimeType, sizeBytes: doc.sizeBytes })));
  }
  const consentRows = await db.select().from(consents).where(eq(consents.userId, user.id));
  const shares = await db.select().from(memberships).where(eq(memberships.userId, user.id));
  await audit(db, { actorId: user.id, action: "export", entityType: "user", entityId: user.id });
  const { passwordHash, phoneVerifyHash, ...safeUser } = user;
  void passwordHash;
  void phoneVerifyHash;
  return Response.json({ user: safeUser, licenses: licenseRows, files, consents: consentRows, shares });
}
