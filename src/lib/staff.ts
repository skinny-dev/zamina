import { desc, eq, ne } from "drizzle-orm";
import type { Db } from "../db/connect";
import { users, type User } from "../db/schema";
import type { Role } from "./roles";
import { endAllSessions } from "./session";

export const listStaff = (db: Db) => db.select().from(users).where(ne(users.role, "CUSTOMER")).orderBy(desc(users.createdAt));

/** Adds a colleague, or changes the role of someone who already has an account. */
export async function setStaff(
  db: Db,
  actor: Pick<User, "phone">,
  { phone, name, role }: { phone: string; name: string; role: Role },
): Promise<"saved" | "self"> {
  if (phone === actor.phone) return "self";
  const [user] = await db
    .insert(users)
    .values({ phone, name, role })
    .onConflictDoUpdate({ target: users.phone, set: { name, role } })
    .returning();
  await endAllSessions(db, user!.id);
  return "saved";
}

export async function setActive(db: Db, actor: Pick<User, "id">, id: string, active: boolean): Promise<"saved" | "self"> {
  if (id === actor.id) return "self";
  await db.update(users).set({ active }).where(eq(users.id, id));
  if (!active) await endAllSessions(db, id);
  return "saved";
}
