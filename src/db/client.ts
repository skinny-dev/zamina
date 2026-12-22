import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "../lib/env";
import * as schema from "./schema";

const connect = () => drizzle(postgres(env().DATABASE_URL, { max: 10 }), { schema });
export type Db = ReturnType<typeof connect>;

const holder = globalThis as unknown as { zaminaDb?: Db };
/** One pool per process, kept across hot reloads. */
export const db = (): Db => (holder.zaminaDb ??= connect());
