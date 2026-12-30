import { createHmac, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { and, desc, eq, gt, lt, sql } from "drizzle-orm";
import type { Db } from "../db/connect";
import { otpCodes, users, type User } from "../db/schema";
import { SmsError, type SendCode } from "./sms";

const MINUTE = 60_000;
export const OTP = {
  digits: 5,
  lifetime: 2 * MINUTE,
  cooldown: 90_000,
  maxAttempts: 3,
  perPhoneHour: 5,
  perIpHour: 30,
} as const;

type Context = { db: Db; secret: string; now?: Date };

export type RequestResult =
  | { ok: true; resendAt: Date }
  | { ok: false; reason: "cooldown"; resendAt: Date }
  | { ok: false; reason: "limit" | "sms" };

export type VerifyResult =
  | { ok: true; user: User }
  | { ok: false; reason: "wrong"; left: number }
  | { ok: false; reason: "expired" | "inactive" };

const hash = (secret: string, id: string, phone: string, code: string) =>
  createHmac("sha256", secret).update(`${id}:${phone}:${code}`).digest("hex");

const lockPhone = (phone: string) => sql`select pg_advisory_xact_lock(hashtextextended(${`otp:${phone}`}, 0))`;

export async function requestCode(
  { db, secret, now = new Date() }: Context,
  input: { phone: string; ip: string | null; send: SendCode; /** Local only: roles are switched often there. */ unlimited?: boolean },
): Promise<RequestResult> {
  const { phone, ip, send, unlimited } = input;
  const code = String(randomInt(10 ** OTP.digits)).padStart(OTP.digits, "0");
  const id = randomUUID();
  const hourAgo = new Date(now.getTime() - 60 * MINUTE);

  // The lock makes "check the limits, then add a code" one step for parallel requests.
  const refused = await db.transaction(async (tx): Promise<RequestResult | null> => {
    await tx.execute(lockPhone(phone));
    if (!unlimited) {
      const recent = await tx
        .select({ createdAt: otpCodes.createdAt })
        .from(otpCodes)
        .where(and(eq(otpCodes.phone, phone), gt(otpCodes.createdAt, hourAgo)))
        .orderBy(desc(otpCodes.createdAt));
      const resendAt = recent[0] && new Date(recent[0].createdAt.getTime() + OTP.cooldown);
      if (resendAt && resendAt > now) return { ok: false, reason: "cooldown", resendAt };
      if (recent.length >= OTP.perPhoneHour) return { ok: false, reason: "limit" };
      if (ip && (await tx.$count(otpCodes, and(eq(otpCodes.ip, ip), gt(otpCodes.createdAt, hourAgo)))) >= OTP.perIpHour)
        return { ok: false, reason: "limit" };
    }
    await tx.insert(otpCodes).values({
      id,
      phone,
      ip,
      codeHash: hash(secret, id, phone, code),
      expiresAt: new Date(now.getTime() + OTP.lifetime),
      createdAt: now,
    });
    return null;
  });
  if (refused) return refused;

  try {
    await send(phone, code);
  } catch (error) {
    // Nothing reached the person, so this try does not count against the limits.
    await db.delete(otpCodes).where(eq(otpCodes.id, id));
    if (!(error instanceof SmsError)) throw error;
    console.error("[sms]", error.message);
    return { ok: false, reason: "sms" };
  }
  return { ok: true, resendAt: new Date(now.getTime() + OTP.cooldown) };
}

export async function verifyCode(
  { db, secret, now = new Date() }: Context,
  { phone, code }: { phone: string; code: string },
): Promise<VerifyResult> {
  return db.transaction(async (tx) => {
    await tx.execute(lockPhone(phone));
    // Only the newest code counts: asking for another one cancels those before it.
    const [row] = await tx
      .select()
      .from(otpCodes)
      .where(eq(otpCodes.phone, phone))
      .orderBy(desc(otpCodes.createdAt))
      .limit(1);
    if (!row || row.consumedAt || row.expiresAt <= now || row.attempts >= OTP.maxAttempts)
      return { ok: false, reason: "expired" };

    if (!timingSafeEqual(Buffer.from(hash(secret, row.id, phone, code), "hex"), Buffer.from(row.codeHash, "hex"))) {
      await tx.update(otpCodes).set({ attempts: row.attempts + 1 }).where(eq(otpCodes.id, row.id));
      const left = OTP.maxAttempts - row.attempts - 1;
      return left > 0 ? { ok: false, reason: "wrong", left } : { ok: false, reason: "expired" };
    }

    await tx.update(otpCodes).set({ consumedAt: now }).where(eq(otpCodes.id, row.id));
    await tx.insert(users).values({ phone }).onConflictDoNothing();
    const [user] = await tx.select().from(users).where(eq(users.phone, phone));
    return user?.active ? { ok: true, user } : { ok: false, reason: "inactive" };
  });
}

/** Codes older than a day hold phone numbers and addresses that nothing needs any more. */
export const purgeCodes = (db: Db, now = new Date()) =>
  db.delete(otpCodes).where(lt(otpCodes.createdAt, new Date(now.getTime() - 24 * 60 * MINUTE)));
