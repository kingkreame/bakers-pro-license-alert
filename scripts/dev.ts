import { spawn } from "node:child_process";
import { closeDb, getDb } from "../src/db";
import { seedDemo } from "./seed";

async function main() {
  await getDb();
  await seedDemo();
  await closeDb();
  const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-H", "127.0.0.1", "-p", "3000"], {
    stdio: "inherit",
    env: process.env,
  });
  child.on("exit", (code) => process.exit(code ?? 0));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
