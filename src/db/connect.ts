import { mkdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle as drizzleLite } from "drizzle-orm/pglite";
import { migrate as migrateLite } from "drizzle-orm/pglite/migrator";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { isPostgres } from "../lib/env";
import * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
export type Connection = { db: Db; migrate: () => Promise<void>; close: () => Promise<void> };

const migrationsFolder = "./drizzle";

/**
 * PostgreSQL by address, or PostgreSQL built into this process with its files in a folder.
 * Only one process at a time may open the folder.
 */
export function connect(url: string, max = 10): Connection {
  if (isPostgres(url)) {
    const client = postgres(url, { max, onnotice: () => {} });
    const db = drizzle(client, { schema });
    return { db, migrate: () => migrate(db, { migrationsFolder }), close: () => client.end() };
  }
  mkdirSync(url, { recursive: true });
  const client = new PGlite(url);
  const db = drizzleLite(client, { schema });
  return { db, migrate: () => migrateLite(db, { migrationsFolder }), close: () => client.close() };
}
