import { closeDb, getDb } from "../src/db";
import { runDailyJob } from "../src/server/job";

async function main() {
  const db = await getDb();
  const result = await runDailyJob(db);
  console.log(result);
  await closeDb();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
