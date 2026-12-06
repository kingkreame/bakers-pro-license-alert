import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import { mkdirSync } from "node:fs";
import path from "node:path";
import * as schema from "./schema";
import { SCHEMA_SQL } from "./sql";
import { LOOKUPS } from "@/content/catalog";
import { verificationLinks } from "./schema";

export type AppDb = PgliteDatabase<typeof schema> & {
  $client: {
    exec: (sql: string) => Promise<unknown>;
    query?: (sql: string) => Promise<unknown>;
    close?: () => Promise<void>;
  };
};

type DbKind = "pglite" | "neon" | "postgres";

type Cache = { db: AppDb; kind: DbKind; migrate: Promise<void> };

const globalCache = globalThis as unknown as { __bpla?: Cache };

export async function createMemoryDb(): Promise<AppDb> {
  const { PGlite } = await import("@electric-sql/pglite");
  const client = new PGlite();
  await client.exec(SCHEMA_SQL);
  return drizzle(client, { schema }) as AppDb;
}

export async function getDb(): Promise<AppDb> {
  if (globalCache.__bpla) {
    await globalCache.__bpla.migrate;
    return globalCache.__bpla.db;
  }
  const opened = await openDatabase();
  const migrate = migrateDatabase(opened.db, opened.kind).then(() => ensureLinks(opened.db));
  globalCache.__bpla = { db: opened.db, kind: opened.kind, migrate };
  await migrate;
  return opened.db;
}

function isNeonHttpHost(databaseUrl: string): boolean {
  try {
    const { hostname } = new URL(databaseUrl);
    return /(^|\.)neon\.tech$|(^|\.)neon\.build$/i.test(hostname);
  } catch {
    return false;
  }
}

async function openDatabase(): Promise<{ db: AppDb; kind: DbKind }> {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (databaseUrl && databaseUrl.startsWith("postgres")) {
    if (isNeonHttpHost(databaseUrl)) {
      const { neon } = await import("@neondatabase/serverless");
      const { drizzle: neonDrizzle } = await import("drizzle-orm/neon-http");
      const sql = neon(databaseUrl);
      const db = neonDrizzle(sql, { schema }) as unknown as AppDb;
      return { db, kind: "neon" };
    }
    // Render Postgres and other standard Postgres URLs (TCP), not Neon HTTP.
    const postgres = (await import("postgres")).default;
    const { drizzle: pgDrizzle } = await import("drizzle-orm/postgres-js");
    const client = postgres(databaseUrl, { max: 5, idle_timeout: 20, connect_timeout: 30 });
    const db = pgDrizzle(client, { schema }) as unknown as AppDb;
    return { db, kind: "postgres" };
  }
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_FILE_DB !== "true") {
    throw new Error("DATABASE_URL is required in production. Use Render Postgres or another Postgres URL.");
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const dir = process.env.DATABASE_PATH || path.join(process.cwd(), "data", "pglite");
  mkdirSync(dir, { recursive: true });
  const client = new PGlite(dir);
  const db = drizzle(client, { schema }) as AppDb;
  return { db, kind: "pglite" };
}

export async function migrateDatabase(db: AppDb, kind: DbKind = "pglite"): Promise<void> {
  if (kind === "pglite") {
    await db.$client.exec(SCHEMA_SQL);
    return;
  }
  if (kind === "postgres") {
    const client = db.$client as unknown as { unsafe: (sql: string) => Promise<unknown> };
    await client.unsafe(SCHEMA_SQL);
    return;
  }
  const statements = SCHEMA_SQL.split(/;\s*\n/).map((part) => part.trim()).filter(Boolean);
  for (const statement of statements) {
    await db.$client.query?.(statement);
  }
}

export async function ensureLinks(db: AppDb): Promise<void> {
  for (const link of LOOKUPS) {
    await db
      .insert(verificationLinks)
      .values({
        id: link.id,
        licenseType: link.type,
        state: link.state,
        name: link.name,
        url: link.url,
        notes: link.notes,
        method: link.method,
      })
      .onConflictDoUpdate({
        target: verificationLinks.id,
        set: {
          licenseType: link.type,
          state: link.state,
          name: link.name,
          url: link.url,
          notes: link.notes,
          method: link.method,
        },
      });
  }
}

export async function closeDb(): Promise<void> {
  const cache = globalCache.__bpla;
  if (!cache) return;
  if (cache.kind === "pglite") {
    if (cache.db.$client.close) await cache.db.$client.close();
  }
  if (cache.kind === "postgres") {
    const client = cache.db.$client as unknown as { end?: (opts?: { timeout?: number }) => Promise<void> };
    if (client.end) await client.end({ timeout: 5 });
  }
  globalCache.__bpla = undefined;
}
