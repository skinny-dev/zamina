import { randomInt } from "node:crypto";
import { and, asc, eq, inArray, isNull, notInArray, or } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../db/connect";
import { caseEvents, cases, files, users, type CaseRow, type User } from "../db/schema";
import { screened, SERVICES, STATUS, step, type Action, type Case, type DocState, type Event, type Status } from "../studio/flow";
import type { Village } from "../studio/land";
import { CLIENTS, isPro, missing, proOf, type Pro } from "../studio/pro";
import { enough, readLand } from "./village";

/** A refusal the person can read. The routes turn it into a 4xx answer. */
export class CaseError extends Error {
  constructor(readonly status: 400 | 403 | 404 | 409, message: string) {
    super(message);
  }
}
const lost = () => new CaseError(404, "این پرونده پیدا نشد.");
const moved = () => new CaseError(409, "این پرونده همین حالا تغییر کرده است. وضعیت تازه را ببینید.");

/** Before payment a request is between the customer and the office. */
const UNPAID: Status[] = ["insufficient", "free", "quote", "quoted", "cancelled", "pay"];

function visible(user: User) {
  const own = eq(cases.customerId, user.id);
  if (user.role === "ADMIN" || user.role === "SUPPORT") return undefined;
  if (user.role === "SENIOR_EXPERT") return or(own, notInArray(cases.status, UNPAID));
  if (user.role === "EXPERT") return or(own, eq(cases.expertId, user.id));
  return own;
}

type Person = Pick<User, "id" | "name" | "phone">;
function show(row: CaseRow, events: Event[], people: Map<string, Person>, user: User): Case {
  const mine = row.customerId === user.id;
  const customer = people.get(row.customerId);
  const expert = row.expertId ? people.get(row.expertId) : undefined;
  // The customer reads the expert's words once the report is approved and issued, not while they are being written.
  const written = !mine || row.status === "done";
  return {
    id: String(row.id), service: row.service, land: row.land, status: row.status, docs: row.docs, note: row.note, parts: row.parts,
    phone: customer?.phone ?? "", client: customer?.name ?? undefined, mine, role: row.clientRole ?? undefined,
    price: row.price ?? undefined, payFailed: row.payFailed, ask: row.ask ?? undefined, track: row.track ?? undefined, sample: row.sample,
    expert: expert ? expert.name || "کارشناس زمینا" : undefined, expertId: row.expertId ?? undefined,
    log: events.filter((e) => !mine || !e.internal),
    ...(written && { opinion: row.opinion ?? undefined, returned: row.returned ?? undefined, pro: row.pro ?? undefined }),
  };
}

async function load(db: Db, rows: CaseRow[], user: User): Promise<Case[]> {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const events = await db.select().from(caseEvents).where(inArray(caseEvents.caseId, ids)).orderBy(asc(caseEvents.id));
  const names = [...new Set(rows.flatMap((r) => [r.customerId, r.expertId]).filter((x): x is string => !!x))];
  const people = new Map((await db.select({ id: users.id, name: users.name, phone: users.phone }).from(users).where(inArray(users.id, names))).map((p) => [p.id, p]));
  const logs = Map.groupBy(events, (e) => e.caseId);
  return rows.map((r) => show(r, (logs.get(r.id) ?? []).map((e) => ({ at: e.at.getTime(), text: e.text, sms: e.sms, internal: e.internal })), people, user));
}

/** Everything the person may see, newest first. */
export async function listCases(db: Db, user: User): Promise<Case[]> {
  const rows = await db.select().from(cases).where(visible(user));
  return load(db, rows.sort((a, b) => b.id - a.id), user);
}
async function oneCase(db: Db, user: User, id: number): Promise<Case> {
  const [found] = await load(db, await db.select().from(cases).where(and(eq(cases.id, id), visible(user))), user);
  if (!found) throw lost();
  return found;
}

const text = (max: number) => z.string().trim().max(max);
const land = z.union([z.strictObject({ code: z.string().min(1).max(40) }), z.strictObject({ ring: z.array(z.number()).max(800) })]);
export const newCase = z.object({
  service: z.enum(SERVICES.map((s) => s.id)),
  land,
  docs: z.record(z.string().max(200), z.union([z.object({ have: z.literal("yes"), id: z.uuid() }), z.object({ have: z.literal("zamina") })])),
  note: text(2000),
  parts: z.array(z.string()).max(20),
  role: z.enum(CLIENTS).optional(),
});

/** Ties uploads to a case. Each must be the person's own and not in use anywhere else. */
async function claim(db: Db, user: User, caseId: number, ids: string[]) {
  if (!ids.length) return new Map<string, string>();
  const rows = await db.update(files).set({ caseId }).where(and(inArray(files.id, ids), eq(files.ownerId, user.id), isNull(files.caseId))).returning();
  if (rows.length !== new Set(ids).size || rows.length !== ids.length) throw new CaseError(400, "یکی از فایل‌ها پیدا نشد. دوباره بارگذاری‌اش کنید.");
  return new Map(rows.map((f) => [f.id, f.name]));
}

export async function createCase(db: Db, v: Village, user: User, input: z.output<typeof newCase>, now = new Date()): Promise<Case> {
  const service = SERVICES.find((s) => s.id === input.service)!;
  const place = readLand(v, input.land);
  if (!place) throw new CaseError(400, "این زمین روی نقشه پیدا نشد. دوباره انتخابش کنید.");
  const known = [...service.must, ...service.may];
  if (Object.keys(input.docs).some((k) => !known.includes(k))) throw new CaseError(400, "یکی از مدارک برای این خدمت نیست.");
  const left = service.must.filter((m) => !input.docs[m]);
  if (left.length) throw new CaseError(400, `این مدارک مانده است: ${left.join("، ")}`);
  const covered = enough(place);

  const id = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(cases)
      .values({
        customerId: user.id, service: service.id, land: input.land, note: input.note, status: screened(service.id, covered),
        parts: (service.parts ?? []).filter((p) => input.parts.includes(p)), clientRole: service.id === "buy" ? (input.role ?? CLIENTS[0]) : null, createdAt: now,
      })
      .returning();
    const names = await claim(tx, user, row!.id, Object.values(input.docs).flatMap((d) => (d.have === "yes" ? [d.id] : [])));
    const docs = Object.fromEntries(known.filter((k) => input.docs[k]).map((k): [string, DocState] => {
      const d = input.docs[k]!;
      return [k, d.have === "yes" ? { have: "yes", id: d.id, file: names.get(d.id) } : { have: "zamina" }];
    }));
    await tx.update(cases).set({ docs }).where(eq(cases.id, row!.id));
    await tx.insert(caseEvents).values([
      { caseId: row!.id, actorId: user.id, at: now, text: "درخواست ثبت شد" },
      { caseId: row!.id, at: now, text: covered ? "غربالگری خودکار: داده کافی است" : "غربالگری خودکار: داده ناکافی" },
    ]);
    return row!.id;
  });
  return oneCase(db, user, id);
}

const said = (max: number) => text(max).min(1);
export const caseAction = z.discriminatedUnion("type", [
  z.object({ type: z.literal("relocate"), land }),
  z.object({ type: z.literal("order") }),
  z.object({ type: z.literal("quote"), price: z.int().min(1000).max(1e12) }),
  z.object({ type: z.literal("accept") }),
  z.object({ type: z.literal("cancel") }),
  z.object({ type: z.literal("pay"), ok: z.boolean() }),
  z.object({ type: z.literal("assign"), expertId: z.uuid() }),
  z.object({ type: z.literal("askDocs"), ask: said(200) }),
  z.object({ type: z.literal("docsOk") }),
  z.object({ type: z.literal("sendDocs"), id: z.uuid() }),
  z.object({ type: z.literal("submit"), opinion: said(10_000) }),
  z.object({ type: z.literal("return"), reason: said(1000) }),
  z.object({ type: z.literal("approve"), final: text(200).optional() }),
  z.object({ type: z.literal("officesDone") }),
  z.object({ type: z.literal("deliver") }),
]);
export type CaseAction = z.output<typeof caseAction>;

/** Whether the step the case is waiting for belongs to this person. */
function mayAct(user: User, row: CaseRow): boolean {
  const own = row.customerId === user.id;
  switch (STATUS[row.status].turn) {
    case "customer": return own;
    case "admin": return user.role === "ADMIN";
    case "expert": return row.expertId === user.id && user.role === "EXPERT";
    // Nobody approves their own report or their own order.
    case "senior": return user.role === "SENIOR_EXPERT" && !own && row.expertId !== user.id;
    default: return false;
  }
}

/** No look-alike letters. With the random part, a code can't be guessed from the case number. */
const LETTERS = "ACDEFGHJKLMNPQRTUVWXY34679";
const year = new Intl.DateTimeFormat("en-u-ca-persian", { year: "numeric", timeZone: "Asia/Tehran" });
const trackCode = (id: number, now: Date) =>
  `ZM-${year.format(now).replace(/\D/g, "")}-${id}-${Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join("")}`;

export async function actOnCase(
  db: Db, v: Village, user: User, id: number, input: CaseAction,
  { demoPay, now = new Date() }: { demoPay: boolean; now?: Date },
): Promise<Case> {
  await db.transaction(async (tx) => {
    // The lock makes two clicks, or two people, take turns.
    const [row] = await tx.select().from(cases).where(and(eq(cases.id, id), visible(user))).for("update");
    if (!row) throw lost();
    const before = show(row, [], new Map(), user);
    if (!mayAct(user, row)) throw new CaseError(403, "این مرحله نوبت شما نیست.");

    let action: Action;
    let pro = row.pro;
    switch (input.type) {
      case "relocate": {
        const place = readLand(v, input.land);
        if (!place) throw new CaseError(400, "این زمین روی نقشه پیدا نشد. دوباره انتخابش کنید.");
        action = { ...input, enough: enough(place) };
        break;
      }
      case "pay":
        if (!demoPay) throw new CaseError(403, "درگاه پرداخت هنوز وصل نیست.");
        action = input;
        break;
      case "assign": {
        const [expert] = await tx.select().from(users).where(and(eq(users.id, input.expertId), eq(users.role, "EXPERT"), eq(users.active, true)));
        if (!expert) throw new CaseError(400, "این کارشناس پیدا نشد.");
        if (expert.id === row.customerId) throw new CaseError(400, "کارشناس نمی‌تواند صاحب همین پرونده باشد.");
        action = { type: "assign", expert: expert.name || "کارشناس زمینا", expertId: expert.id };
        break;
      }
      case "sendDocs": {
        if (row.status !== "docs") throw moved();
        const names = await claim(tx, user, id, [input.id]);
        action = { type: "sendDocs", id: input.id, file: names.get(input.id)! };
        break;
      }
      case "submit": {
        const place = readLand(v, row.land);
        if (isPro(before) && place) {
          const left = missing(proOf(before, v, place));
          if (left.length) throw new CaseError(400, `پیش از فرستادن این‌ها را کامل کنید: ${left.join("، ")}`);
        }
        action = input;
        break;
      }
      case "approve":
        if (isPro(before)) {
          if (!input.final) throw new CaseError(400, "نام و تخصص تأییدکننده را بنویسید.");
          pro = { ...pro, final: input.final };
        }
        action = input;
        break;
      case "deliver":
        action = { type: "deliver", track: trackCode(id, now) };
        break;
      default:
        action = input;
    }

    const after = step(before, action, now.getTime());
    if (after === before) throw moved();
    await tx
      .update(cases)
      .set({
        status: after.status, land: after.land, docs: after.docs, price: after.price ?? null, payFailed: after.payFailed ?? false, expertId: after.expertId ?? null,
        ask: after.ask ?? null, opinion: after.opinion ?? null, returned: after.returned ?? null, track: after.track ?? null, pro,
      })
      .where(eq(cases.id, id));
    await tx.insert(caseEvents).values(after.log.map((e) => ({ caseId: id, actorId: user.id, at: now, text: e.text, sms: !!e.sms, internal: !!e.internal })));
  });
  return oneCase(db, user, id);
}

const line = z.string().max(500);
const long = z.string().max(5000);
const each = <T extends z.ZodType>(x: T) => z.record(z.string().max(40), x);
export const proPart = z
  .object({
    visit: line, verdict: z.enum(["", "clear", "if", "risky"]), summary: long, points: z.array(line).max(10), before: long,
    address: line, kind: line, plate: line, deedArea: line, surveyArea: line, hold: line,
    rows: each(z.object({ r: line, src: line })), means: each(long),
    from: line, to: line, ask: line, basis: z.array(line).max(10), up: long, down: long,
    risks: z.array(z.object({ risk: line, level: line, fix: line, cost: line })).max(50), advice: long,
    gaps: each(z.object({ why: line, how: line })), tech: line, legal: line,
  })
  .partial();

/** Saves what the expert has written so far. */
export async function savePro(db: Db, user: User, id: number, part: Partial<Pro>): Promise<void> {
  await db.transaction(async (tx) => {
    const [row] = await tx.select().from(cases).where(and(eq(cases.id, id), visible(user))).for("update");
    if (!row) throw lost();
    if (row.status !== "work" || !mayAct(user, row)) throw new CaseError(403, "این گزارش الان دست شما نیست.");
    await tx.update(cases).set({ pro: { ...row.pro, ...part } }).where(eq(cases.id, id));
  });
}

/** What anyone with the code on a report may learn: that it is genuine, and its result. */
export async function findReport(db: Db, track: string) {
  const [row] = await db.select().from(cases).where(and(eq(cases.track, track), eq(cases.status, "done")));
  if (!row) return null;
  const events = await db.select().from(caseEvents).where(eq(caseEvents.caseId, row.id)).orderBy(asc(caseEvents.id));
  return { service: row.service, land: row.land, at: events.at(-1)!.at.getTime(), verdict: row.pro?.verdict || undefined, sample: row.sample };
}
export type FoundReport = NonNullable<Awaited<ReturnType<typeof findReport>>>;

/** An uploaded file, if this person may open it. */
export async function findFile(db: Db, user: User, id: string) {
  const [file] = await db.select().from(files).where(eq(files.id, id));
  if (!file) return null;
  if (file.ownerId === user.id) return file;
  if (!file.caseId) return null;
  const [row] = await db.select({ id: cases.id }).from(cases).where(and(eq(cases.id, file.caseId), visible(user)));
  return row ? file : null;
}
