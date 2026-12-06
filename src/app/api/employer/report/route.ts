import { and, eq, gte } from "drizzle-orm";
import { getDb } from "@/db";
import { lapseEvents, users } from "@/db/schema";
import { monthlyReportLines } from "@/lib/care";
import { textPdf } from "@/lib/pdf";
import { todayISO } from "@/lib/dates";
import { currentUser } from "@/server/auth";
import { membershipsForOrg, orgById } from "@/server/store";
import { viewsForUser } from "@/server/present";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await currentUser();
  if (!user?.organizationId || (user.role !== "employer" && user.role !== "admin")) {
    return new Response("Forbidden", { status: 403 });
  }
  const db = await getDb();
  const org = await orgById(db, user.organizationId);
  const members = await membershipsForOrg(db, user.organizationId);
  const ids = members.filter((member) => member.status === "consented" && member.userId).map((member) => member.userId!);
  const people = ids.length ? await db.select().from(users).where(eq(users.id, ids[0])) : [];
  const roster: { worker: string; label: string; health: string; daysLeft: number | null }[] = [];
  for (const member of members.filter((row) => row.status === "consented" && row.userId)) {
    const [person] = await db.select().from(users).where(eq(users.id, member.userId!)).limit(1);
    const views = await viewsForUser(db, member.userId!);
    for (const view of views) {
      roster.push({
        worker: person?.name ?? "Worker",
        label: `${view.typeName} ${view.state}`,
        health: view.health,
        daysLeft: view.daysLabel.includes("left") ? Number(view.daysLabel.split(" ")[0]) : view.daysLabel === "Expires today" ? 0 : null,
      });
    }
  }
  const monthStart = `${todayISO().slice(0, 7)}-01T00:00:00.000Z`;
  const lapses = await db.select().from(lapseEvents).where(and(eq(lapseEvents.organizationId, user.organizationId), gte(lapseEvents.recordedAt, monthStart)));
  const lines = monthlyReportLines({
    orgName: org?.name ?? "Employer",
    asOf: todayISO(),
    healths: roster.map((row) => row.health),
    expiring: roster.filter((row) => row.daysLeft !== null && row.daysLeft <= 90).map((row) => ({ worker: row.worker, label: row.label, daysLeft: row.daysLeft! })),
    lapsesAvoided: lapses.length,
  });
  void people;
  const pdf = textPdf(lines);
  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": "attachment; filename=license-report.pdf",
    },
  });
}
