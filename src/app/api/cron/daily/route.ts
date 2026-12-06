import { cronAuthorized } from "@/lib/cron-auth";
import { getDb } from "@/db";
import { runDailyJob } from "@/server/job";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  if (!cronAuthorized(process.env, request.headers.get("authorization"))) {
    return new Response("Unauthorized", { status: 401 });
  }
  try {
    const db = await getDb();
    const result = await runDailyJob(db);
    return Response.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "job failed";
    return Response.json({ error: message }, { status: 500 });
  }
}
