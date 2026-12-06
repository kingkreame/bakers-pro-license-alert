import { inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { toCsv } from "@/lib/csv";
import { currentUser } from "@/server/auth";
import { membershipsForOrg } from "@/server/store";
import { viewsForUser } from "@/server/present";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await currentUser();
  if (!user?.organizationId || (user.role !== "employer" && user.role !== "admin")) {
    return new Response("Forbidden", { status: 403 });
  }
  const db = await getDb();
  const members = await membershipsForOrg(db, user.organizationId);
  const ids = members.filter((member) => member.status === "consented" && member.userId).map((member) => member.userId!);
  const people = ids.length ? await db.select().from(users).where(inArray(users.id, ids)) : [];
  const rows = [["worker", "email", "license", "state", "number", "expires", "health", "days"]];
  for (const person of people) {
    const views = await viewsForUser(db, person.id);
    for (const view of views) {
      rows.push([person.name, person.email, view.typeName, view.state, view.number, view.expiresOn ?? "", view.health, view.daysLabel]);
    }
  }
  return new Response(toCsv(rows), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": "attachment; filename=roster.csv" },
  });
}
