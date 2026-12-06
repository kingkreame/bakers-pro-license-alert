import { closeDb, getDb } from "../src/db";

async function main() {
  await getDb();
  console.log("Database is ready.");
  await closeDb();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
