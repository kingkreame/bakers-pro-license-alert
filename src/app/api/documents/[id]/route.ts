import { canViewLicense } from "@/lib/policy";
import { getDb } from "@/db";
import { currentUser } from "@/server/auth";
import { audit, docById, licenseById, membershipFor, nowIso } from "@/server/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const user = await currentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const db = await getDb();
  const doc = await docById(db, id);
  if (!doc) return new Response("Not found", { status: 404 });
  const license = await licenseById(db, doc.licenseId);
  if (!license) return new Response("Not found", { status: 404 });
  const membership = user.organizationId ? await membershipFor(db, user.organizationId, license.userId) : null;
  if (!canViewLicense({ id: user.id, role: user.role, organizationId: user.organizationId }, license.userId, membership)) {
    return new Response("Forbidden", { status: 403 });
  }
  await audit(db, { actorId: user.id, action: "document.view", entityType: "document", entityId: doc.id, metadata: nowIso() });
  const bytes = Buffer.from(doc.dataBase64, "base64");
  return new Response(bytes, {
    headers: {
      "Content-Type": doc.mimeType,
      "Content-Disposition": `${doc.mimeType === "application/pdf" ? "attachment" : "inline"}; filename="${doc.fileName.replace(/"/g, "")}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
