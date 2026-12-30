import { connect } from "../src/db/connect";
import { users } from "../src/db/schema";
import { normalizePhone } from "../src/lib/phone";

const phone = normalizePhone(process.argv[2] ?? "");
if (!phone) throw new Error("Usage: pnpm db:make-admin 09xxxxxxxxx");
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
const { db, close } = connect(process.env.DATABASE_URL, 1);
await db.insert(users).values({ phone, role: "ADMIN" }).onConflictDoUpdate({ target: users.phone, set: { role: "ADMIN", active: true } });
await close();
console.log(`${phone} is an admin now.`);
