import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "@/db/client";
import * as schema from "@/db/schema";
import { OTP, purgeCodes, requestCode, verifyCode } from "@/lib/otp";
import { createSession, endSession, findSessionUser } from "@/lib/session";
import { SmsError } from "@/lib/sms";
import { setActive, setStaff } from "@/lib/staff";
import { TEST_URL } from "./setup-db";

const client = postgres(TEST_URL, { max: 10 });
const db: Db = drizzle(client, { schema });
const secret = "x".repeat(32);
const phone = "09120000000";
const start = new Date("2026-01-01T00:00:00Z");
const after = (ms: number) => new Date(start.getTime() + ms);

let sent: string[] = [];
const send = async (_: string, code: string) => void sent.push(code);
const ask = (now = start, ip: string | null = null, to = phone) => requestCode({ db, secret, now }, { phone: to, ip, send });
const check = (code: string, now = start, from = phone) => verifyCode({ db, secret, now }, { phone: from, code });
const wrong = () => (sent.at(-1) === "00000" ? "11111" : "00000");

beforeEach(async () => {
  sent = [];
  await db.execute(sql`truncate users, sessions, otp_codes cascade`);
});
afterAll(() => client.end());

describe("codes", () => {
  it("signs in with the right code once and creates a customer", async () => {
    await ask();
    expect(sent[0]).toMatch(/^\d{5}$/);
    expect(await check(sent[0]!)).toMatchObject({ ok: true, user: { phone, role: "CUSTOMER" } });
    expect(await check(sent[0]!)).toEqual({ ok: false, reason: "expired" });
  });

  it("never stores the code itself", async () => {
    await ask();
    const [row] = await db.select().from(schema.otpCodes);
    expect(row!.codeHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("stops after three wrong tries, even for the right code", async () => {
    await ask();
    expect(await check(wrong())).toEqual({ ok: false, reason: "wrong", left: 2 });
    expect(await check(wrong())).toEqual({ ok: false, reason: "wrong", left: 1 });
    expect(await check(wrong())).toEqual({ ok: false, reason: "expired" });
    expect(await check(sent[0]!)).toEqual({ ok: false, reason: "expired" });
  });

  it("allows only three tries when many arrive together", async () => {
    await ask();
    const bad = wrong();
    const results = await Promise.all(Array.from({ length: 10 }, () => check(bad)));
    expect(results.filter((r) => !r.ok && r.reason === "wrong")).toHaveLength(2);
    expect((await db.select().from(schema.otpCodes))[0]!.attempts).toBe(3);
  });

  it("lets a code in only once when it arrives twice together", async () => {
    await ask();
    const results = await Promise.all([check(sent[0]!), check(sent[0]!)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
  });

  it("refuses an expired code, an older code and another phone's code", async () => {
    await ask();
    expect(await check(sent[0]!, start, "09120000001")).toEqual({ ok: false, reason: "expired" });
    expect(await check(sent[0]!, after(OTP.lifetime))).toEqual({ ok: false, reason: "expired" });
    await ask(after(OTP.cooldown));
    if (sent[0] !== sent[1]) expect(await check(sent[0]!, after(OTP.cooldown))).toMatchObject({ ok: false, reason: "wrong" });
    expect(await check(sent[1]!, after(OTP.cooldown))).toMatchObject({ ok: true });
  });

  it("sends one message when requests arrive together", async () => {
    const results = await Promise.all(Array.from({ length: 5 }, () => ask()));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(sent).toHaveLength(1);
  });

  it("limits a phone per hour, then opens again", async () => {
    for (let i = 0; i < OTP.perPhoneHour; i++) expect(await ask(after(i * OTP.cooldown))).toMatchObject({ ok: true });
    expect(await ask(after(OTP.perPhoneHour * OTP.cooldown))).toEqual({ ok: false, reason: "limit" });
    expect(await ask(after(2 * 3_600_000))).toMatchObject({ ok: true });
  });

  it("limits one address across phones", async () => {
    for (let i = 0; i < OTP.perIpHour; i++) await ask(start, "1.2.3.4", `0913${String(i).padStart(7, "0")}`);
    expect(await ask(start, "1.2.3.4")).toEqual({ ok: false, reason: "limit" });
    expect(await ask(start, "5.6.7.8")).toMatchObject({ ok: true });
  });

  it("does not count a message that was not sent", async () => {
    const failing = async () => Promise.reject(new SmsError("down"));
    expect(await requestCode({ db, secret, now: start }, { phone, ip: null, send: failing })).toEqual({ ok: false, reason: "sms" });
    expect(await ask()).toMatchObject({ ok: true });
  });

  it("removes codes after a day", async () => {
    await ask();
    await purgeCodes(db, after(25 * 3_600_000));
    expect(await db.$count(schema.otpCodes)).toBe(0);
  });
});

describe("sessions and staff", () => {
  const add = async (role: schema.User["role"], to = phone) => (await db.insert(schema.users).values({ phone: to, role }).returning())[0]!;

  it("finds the user until expiry or sign-out", async () => {
    const user = await add("CUSTOMER");
    const { token, expiresAt } = await createSession(db, user, start);
    expect((await findSessionUser(db, token, start))?.id).toBe(user.id);
    expect(await findSessionUser(db, token, expiresAt)).toBeNull();
    expect(await findSessionUser(db, "made-up", start)).toBeNull();
    await endSession(db, token);
    expect(await findSessionUser(db, token, start)).toBeNull();
  });

  it("keeps staff signed in for hours, customers for a month", async () => {
    const length = async (user: schema.User) => (await createSession(db, user, start)).expiresAt.getTime() - start.getTime();
    expect(await length(await add("ADMIN"))).toBe(12 * 3_600_000);
    expect(await length(await add("CUSTOMER", "09120000001"))).toBe(30 * 24 * 3_600_000);
  });

  it("signs a person out when the role changes or the account is turned off", async () => {
    const admin = await add("ADMIN", "09121111111");
    const user = await add("CUSTOMER");
    const first = await createSession(db, user, start);
    await setStaff(db, admin, { phone, name: "نمونه", role: "EXPERT" });
    expect(await findSessionUser(db, first.token, start)).toBeNull();
    const second = await createSession(db, user, start);
    await setActive(db, admin, user.id, false);
    expect(await findSessionUser(db, second.token, start)).toBeNull();
    await ask();
    expect(await check(sent[0]!)).toEqual({ ok: false, reason: "inactive" });
  });

  it("does not let an admin change their own role or state", async () => {
    const admin = await add("ADMIN");
    expect(await setStaff(db, admin, { phone, name: "نمونه", role: "CUSTOMER" })).toBe("self");
    expect(await setActive(db, admin, admin.id, false)).toBe("self");
    expect((await db.select().from(schema.users))[0]).toMatchObject({ role: "ADMIN", active: true });
  });
});
