import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lte } from "drizzle-orm";
import type { Db } from "../db/connect";
import { sessions, users, type User } from "../db/schema";

const HOUR = 3_600_000;
const lifetime = (user: Pick<User, "role">) => (user.role === "CUSTOMER" ? 30 * 24 * HOUR : 12 * HOUR);
const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(db: Db, user: Pick<User, "id" | "role">, now = new Date()) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now.getTime() + lifetime(user));
  await db.delete(sessions).where(and(eq(sessions.userId, user.id), lte(sessions.expiresAt, now)));
  await db.insert(sessions).values({ tokenHash: digest(token), userId: user.id, expiresAt, createdAt: now });
  return { token, expiresAt };
}

/** Role and active state come from the users table each time, so a change applies at once. */
export async function findSessionUser(db: Db, token: string, now = new Date()): Promise<User | null> {
  const [row] = await db
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, digest(token)), gt(sessions.expiresAt, now), eq(users.active, true)));
  return row?.user ?? null;
}

export const endSession = (db: Db, token: string) => db.delete(sessions).where(eq(sessions.tokenHash, digest(token)));
export const endAllSessions = (db: Db, userId: string) => db.delete(sessions).where(eq(sessions.userId, userId));
