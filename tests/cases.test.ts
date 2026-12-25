import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { connect } from "@/db/connect";
import { seedLocal } from "@/db/seed";
import { files, users, type User } from "@/db/schema";
import { actOnCase, createCase, findFile, findReport, listCases, savePro, type CaseAction } from "@/lib/cases";
import { saveUpload, UPLOAD } from "@/lib/uploads";
import type { Village } from "@/studio/land";
import { samplePro } from "@/studio/pro";
import { TEST_URL } from "./setup-db";

const square = (x: number, y: number, s: number) => [x, y, x + s, y, x + s, y + s, x, y + s, x, y];
const parcel = { code: "1", g: [square(0, 0, 20)], c: [10, 10] as [number, number], ll: [36.5, 52.1] as [number, number], area: 400, per: 80, lu: "مسکونی", pu: "", road: "", nb: "", val: "", pr: "", rw: 0, rc: "", rd: 0, fac: {} };
const v: Village = { name: "نمونه", sample: true, x0: 600000, y0: 4040000, zone: 39, parcels: [parcel], limit: [[square(-50, -50, 200)]], roads: [], power: [], plan: [] };
const DEED = "سند مالکیت یا مدرک جایگزین";

const { db, close } = connect(TEST_URL);
let dir = "";
let who: Record<"customer" | "other" | "expert" | "expert2" | "senior" | "admin" | "support", User>;
beforeAll(async () => { dir = await mkdtemp(path.join(tmpdir(), "zamina-")); });
afterAll(async () => { await close(); await rm(dir, { recursive: true }); });
beforeEach(async () => {
  await db.execute(sql`truncate users, sessions, otp_codes, cases, case_events, files cascade`);
  const roles = { customer: "CUSTOMER", other: "CUSTOMER", expert: "EXPERT", expert2: "EXPERT", senior: "SENIOR_EXPERT", admin: "ADMIN", support: "SUPPORT" } as const;
  const rows = await db.insert(users).values(Object.entries(roles).map(([name, role], i) => ({ name, role, phone: `0970000010${i}` }))).returning();
  who = Object.fromEntries(rows.map((r) => [r.name, r])) as typeof who;
});

const put = async (user: User, name = "سند.pdf", size = 5) => {
  const r = await saveUpload(db, dir, user, new File([new Uint8Array(size)], name));
  if (!r.ok) throw new Error(r.reason);
  return r.id;
};
const order = async (user = who.customer, id?: string) =>
  createCase(db, v, user, { service: "buy", land: { code: "1" }, docs: { [DEED]: { have: "yes", id: id ?? (await put(user)) } }, note: "", parts: [], role: "خریدار" });
const act = (user: User, id: string, a: CaseAction, demoPay = true) => actOnCase(db, v, user, +id, a, { demoPay });
async function toWork() {
  const { id } = await order();
  await act(who.customer, id, { type: "order" });
  await act(who.admin, id, { type: "quote", price: 5_000_000 });
  await act(who.customer, id, { type: "accept" });
  await act(who.customer, id, { type: "pay", ok: true });
  await act(who.admin, id, { type: "assign", expertId: who.expert.id });
  await act(who.expert, id, { type: "docsOk" });
  return id;
}

describe("the pre-purchase order", () => {
  it("goes from the request to a report anyone can verify", async () => {
    const id = await toWork();
    await expect(act(who.expert, id, { type: "submit", opinion: "x" })).rejects.toThrow("نتیجه‌ی کلی");
    await savePro(db, who.expert, +id, samplePro);
    await act(who.expert, id, { type: "submit", opinion: "خوب است" });
    const waiting = (await listCases(db, who.customer))[0];
    expect(waiting.status).toBe("senior");
    expect([waiting.pro, waiting.opinion]).toEqual([undefined, undefined]);

    await act(who.senior, id, { type: "return", reason: "منبع ندارد" });
    const seen = (await listCases(db, who.customer))[0];
    expect(seen.returned).toBeUndefined();
    expect(JSON.stringify(seen)).not.toContain("منبع ندارد");
    expect((await listCases(db, who.expert))[0].returned).toBe("منبع ندارد");

    await act(who.expert, id, { type: "submit", opinion: "خوب است" });
    await expect(act(who.senior, id, { type: "approve" })).rejects.toThrow("تأییدکننده");
    await act(who.senior, id, { type: "approve", final: "ارشد" });
    await act(who.admin, id, { type: "deliver" });
    const done = (await listCases(db, who.customer))[0];
    expect(done).toMatchObject({ status: "done", opinion: "خوب است", pro: { final: "ارشد" } });
    expect(done.track).toMatch(new RegExp(`^ZM-1\\d{3}-${id}-[A-Z0-9]{6}$`));
    const found = await findReport(db, done.track!);
    expect(found).toMatchObject({ service: "buy", verdict: "if" });
    expect(JSON.stringify(found)).not.toContain(who.customer.phone);
    expect(await findReport(db, `ZM-1405-${id}`)).toBeNull();
  });

  it("asks for a missing paper and keeps it beside the others", async () => {
    const id = await toWork().then(() => order(who.other)).then((c) => c.id);
    await act(who.other, id, { type: "order" });
    await act(who.admin, id, { type: "quote", price: 5000 });
    await act(who.other, id, { type: "accept" });
    await act(who.other, id, { type: "pay", ok: true });
    await act(who.admin, id, { type: "assign", expertId: who.expert.id });
    await act(who.expert, id, { type: "askDocs", ask: DEED });
    await expect(act(who.other, id, { type: "sendDocs", id: await put(who.customer) })).rejects.toThrow("پیدا نشد");
    const c = await act(who.other, id, { type: "sendDocs", id: await put(who.other, "دوم.pdf") });
    expect(c.status).toBe("review");
    expect(Object.values(c.docs).map((d) => d.file)).toEqual(["سند.pdf", "دوم.pdf"]);
  });

  it("judges the land itself: outside the map layers there is not enough data", async () => {
    const docs = { [DEED]: { have: "zamina" as const } };
    const far = await createCase(db, v, who.customer, { service: "buy", land: { ring: square(5000, 5000, 30) }, docs, note: "", parts: [] });
    expect(far.status).toBe("insufficient");
    expect((await act(who.customer, far.id, { type: "relocate", land: { ring: square(2, 2, 10) } })).status).toBe("free");
    for (const land of [{ code: "9" }, { ring: [0, 0, 1, 1, 0, 0] }, { ring: square(9e6, 9e6, 20) }])
      await expect(createCase(db, v, who.customer, { service: "buy", land, docs, note: "", parts: [] })).rejects.toThrow("پیدا نشد");
    await expect(createCase(db, v, who.customer, { service: "buy", land: { code: "1" }, docs: {}, note: "", parts: [] })).rejects.toThrow("مانده");
  });
});

describe("who may do and see what", () => {
  it("lets only the right person take a step", async () => {
    const { id } = await order();
    await expect(act(who.other, id, { type: "order" })).rejects.toThrow("پیدا نشد");
    await expect(act(who.admin, id, { type: "order" })).rejects.toThrow("نوبت شما نیست");
    await act(who.customer, id, { type: "order" });
    await expect(act(who.customer, id, { type: "quote", price: 1000 })).rejects.toThrow("نوبت شما نیست");
    await expect(act(who.support, id, { type: "quote", price: 1000 })).rejects.toThrow("نوبت شما نیست");
    await expect(act(who.admin, id, { type: "deliver" })).rejects.toThrow("تغییر کرده");
    await act(who.admin, id, { type: "quote", price: 1000 });
    await act(who.customer, id, { type: "accept" });
    await expect(act(who.customer, id, { type: "pay", ok: true }, false)).rejects.toThrow("درگاه");
  });
  it("shows an expert only their own cases, and a senior only paid ones", async () => {
    const id = await toWork();
    await order();
    expect((await listCases(db, who.expert)).map((c) => c.id)).toEqual([id]);
    expect(await listCases(db, who.expert2)).toEqual([]);
    expect((await listCases(db, who.senior)).map((c) => c.id)).toEqual([id]);
    expect(await listCases(db, who.other)).toEqual([]);
    expect(await listCases(db, who.support)).toHaveLength(2);
    await expect(savePro(db, who.expert2, +id, { summary: "x" })).rejects.toThrow();
    await expect(savePro(db, who.admin, +id, { summary: "x" })).rejects.toThrow("دست شما نیست");
  });
  it("takes a step once when it arrives twice together", async () => {
    const { id } = await order();
    await act(who.customer, id, { type: "order" });
    const both = await Promise.allSettled([1000, 2000].map((price) => act(who.admin, id, { type: "quote", price })));
    expect(both.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  });
});

describe("documents", () => {
  it("opens a file for its owner and the people on the case only", async () => {
    const file = await put(who.customer);
    expect(await findFile(db, who.admin, file)).toBeNull(); // not sent with a request yet
    await order(who.customer, file);
    expect(await findFile(db, who.customer, file)).toMatchObject({ name: "سند.pdf" });
    expect(await findFile(db, who.admin, file)).not.toBeNull();
    expect(await findFile(db, who.other, file)).toBeNull();
    expect(await findFile(db, who.expert, file)).toBeNull();
    await expect(order(who.customer, file)).rejects.toThrow("فایل"); // one file, one case
    await expect(order(who.other, await put(who.customer))).rejects.toThrow("فایل");
    expect(await listCases(db, who.other)).toEqual([]);
  });
  it("refuses other kinds, empty and huge files, and never uses the name as a path", async () => {
    const save = (name: string, size = 5) => saveUpload(db, dir, who.customer, new File([new Uint8Array(size)], name));
    expect(await save("page.html")).toEqual({ ok: false, reason: "type" });
    expect(await save("a.pdf", 0)).toEqual({ ok: false, reason: "size" });
    expect(await save("a.pdf", UPLOAD.bytes + 1)).toEqual({ ok: false, reason: "size" });
    const r = await save("../../x.pdf");
    expect(r).toMatchObject({ ok: true, name: "....x.pdf" });
    expect(await readdir(dir)).toContain((r as { id: string }).id);
  });
  it("clears uploads that were never sent", async () => {
    const id = await put(who.customer);
    await db.update(files).set({ createdAt: new Date(Date.now() - 8 * 86_400_000) }).where(eq(files.id, id));
    await put(who.customer);
    expect(await db.$count(files, eq(files.id, id))).toBe(0);
    expect(await readdir(dir)).not.toContain(id);
  });
});

it("runs on the built-in database too, and seeds it once", async () => {
  const lite = connect(path.join(dir, "db"));
  await lite.migrate();
  await seedLocal(lite.db);
  await seedLocal(lite.db);
  const [customer] = await lite.db.select().from(users).where(eq(users.role, "CUSTOMER"));
  const seen = await listCases(lite.db, customer);
  expect(seen.map((c) => [c.id, c.status])).toEqual([["1003", "quoted"], ["1002", "work"], ["1001", "done"]]);
  expect((await actOnCase(lite.db, v, customer, 1003, { type: "accept" }, { demoPay: true })).status).toBe("pay");
  await lite.close();
}, 30_000);
