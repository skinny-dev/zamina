import { env } from "../lib/env";
import { connect, type Db } from "./connect";

export type { Db };

const holder = globalThis as unknown as { zaminaDb?: Db };
/** One pool per process, kept across hot reloads. */
export const db = (): Db => (holder.zaminaDb ??= connect(env().DATABASE_URL).db);
