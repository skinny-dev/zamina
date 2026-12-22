import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { users } from "../src/db/schema";
import { normalizePhone } from "../src/lib/phone";

const phone = normalizePhone(process.argv[2] ?? "");
if (!phone) throw new Error("Usage: pnpm db:make-admin 09xxxxxxxxx");
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
const client = postgres(process.env.DATABASE_URL, { max: 1 });
await drizzle(client)
  .insert(users)
  .values({ phone, role: "ADMIN" })
  .onConflictDoUpdate({ target: users.phone, set: { role: "ADMIN", active: true } });
await client.end();
console.log(`${phone} is an admin now.`);
