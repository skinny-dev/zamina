import type { CaseAction } from "@/lib/cases";
import { normalizePhone } from "@/lib/phone";
import { screened, SERVICES, STATUS, step, type Action, type Case, type DocState, type Status } from "@/studio/flow";
import { resolveLand, type LandRef, type Village } from "@/studio/land";
import type { PlanShape } from "@/studio/plan";
import { missing, isPro, proOf, type Pro } from "@/studio/pro";
import { samples } from "@/studio/samples";
import type { Me, Session, Staff } from "@/studio/store";
import { TESTERS } from "@/studio/testers";

/**
 * Stands in for the server in the online demo: the same steps from src/studio/flow.ts, kept in this browser only.
 * The real rules are in src/lib/cases.ts.
 */
type User = Me & { active: boolean };
type Row = Case & { customerId: string };
type Kept = { users: User[]; rows: Row[]; plans: { id: string; name: string; shapes: PlanShape[] }[]; files: [string, string][]; me?: string; next: number };
const KEY = "zamina-demo-1";
const load = (): Kept | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch { return null; } };
class Refusal extends Error {}
const no = (text: string): never => { throw new Refusal(text); };

const CODE = "12345";
const UNPAID: Status[] = ["insufficient", "free", "quote", "quoted", "cancelled", "pay"];
const user = (id: string, phone: string, name: string, role: Me["role"]): User => ({ id, phone, name, role, email: "", city: "", sms: true, saved: [], seen: 0, active: true });

export function serve() {
  const real = window.fetch.bind(window);
  const land = real("./data/village.json").then((r) => r.json() as Promise<Village>);
  const kept = load();
  const users = kept?.users ?? TESTERS.map((t, i) => user(`u${i}`, t.phone, t.name, t.role));
  const expert = users.find((u) => u.role === "EXPERT")!;
  let rows: Row[] = kept?.rows ?? samples(Date.now()).map(({ expert: has, ...s }, i): Row => ({ ...s, id: String(1001 + i), service: "buy", customerId: "u0", phone: users[0].phone, note: "", role: "خریدار", sample: true, ...(has && { expert: expert.name, expertId: expert.id }) })).reverse();
  const plans = kept?.plans ?? [];
  const files = new Map(kept?.files);
  let me: User | null = users.find((u) => u.id === kept?.me) ?? null;
  let next = kept?.next ?? 1001 + rows.length;
  const save = () => {
    const all: Kept = { users, rows, plans, files: [...files], me: me?.id, next };
    // A large plan may not fit; the rest is still worth keeping.
    for (const x of [all, { ...all, plans: [] }]) try { return localStorage.setItem(KEY, JSON.stringify(x)); } catch { /* storage is optional */ }
  };

  const sees = (c: Row, u: User) => c.customerId === u.id || u.role === "ADMIN" || u.role === "SUPPORT" || (u.role === "SENIOR_EXPERT" && !UNPAID.includes(c.status)) || (u.role === "EXPERT" && c.expertId === u.id);
  const show = ({ customerId, ...c }: Row, u: User): Case => {
    const mine = customerId === u.id;
    const shown = { ...c, mine, client: users.find((x) => x.id === customerId)?.name || undefined, log: c.log.filter((e) => !mine || !e.internal) };
    return mine && c.status !== "done" ? { ...shown, opinion: undefined, returned: undefined, pro: undefined } : shown;
  };
  const staff = (): Staff[] => users.filter((u) => u.role !== "CUSTOMER").map(({ id, name, phone, role, active }) => ({ id, name, phone, role, active }));
  const session = (): Session => ({ me, cases: me ? rows.filter((c) => sees(c, me!)).map((c) => show(c, me!)) : [], staff: me?.role === "ADMIN" ? staff() : [], plans: plans.map(({ id, name }) => ({ id, name })), local: true });
  const mayAct = (c: Row, u: User) => {
    const own = c.customerId === u.id;
    switch (STATUS[c.status].turn) {
      case "customer": return own;
      case "admin": return u.role === "ADMIN";
      case "expert": return u.role === "EXPERT" && c.expertId === u.id;
      case "senior": return u.role === "SENIOR_EXPERT" && !own && c.expertId !== u.id;
      default: return false;
    }
  };
  const enough = (v: Village, ref: LandRef) => { const l = resolveLand(v, ref) ?? no("این زمین روی نقشه پیدا نشد."); return !l.drawn || l.within.length > 0; };

  async function act(c: Row, input: CaseAction): Promise<Row> {
    const v = await land;
    let action: Action;
    let pro = c.pro;
    if (input.type === "relocate") action = { ...input, enough: enough(v, input.land) };
    else if (input.type === "assign") { const e = users.find((u) => u.id === input.expertId && u.active) ?? no("این کارشناس پیدا نشد."); action = { type: "assign", expert: e.name, expertId: e.id }; }
    else if (input.type === "sendDocs") action = { ...input, file: files.get(input.id) ?? no("فایل پیدا نشد.") };
    else if (input.type === "deliver") action = { type: "deliver", track: `ZM-1405-${c.id}-${Math.random().toString(36).slice(2, 8).toUpperCase()}` };
    else action = input;
    if (input.type === "submit" && isPro(c)) { const left = missing(proOf(c, v, resolveLand(v, c.land)!)); if (left.length) no(`پیش از فرستادن این‌ها را کامل کنید: ${left.join("، ")}`); }
    if (input.type === "approve" && isPro(c)) pro = { ...pro, final: input.final };
    const after = step(c, action);
    if (after === c) no("این پرونده همین حالا تغییر کرده است.");
    return { ...c, ...after, pro };
  }

  async function answer(path: string, method: string, query: URLSearchParams, body: unknown): Promise<unknown> {
    const [root, id, more] = path.split("/");
    if (root === "state") return session();
    if (root === "login") {
      const { phone: typed, code } = body as { phone: string; code?: string };
      const phone = normalizePhone(typed) ?? no("شماره‌ی موبایل درست نیست. نمونه: ۰۹۱۲۱۲۳۴۵۶۷");
      if (id !== "verify") return { phone, wait: 0, code: CODE };
      if (code !== CODE) no("کد درست نیست.");
      let found = users.find((u) => u.phone === phone);
      if (!found) users.push((found = user(`u${users.length}`, phone, "", "CUSTOMER")));
      if (!found.active) no("این حساب غیرفعال است.");
      me = found;
      return {};
    }
    if (root === "track") {
      const c = rows.find((x) => x.track === query.get("code")?.trim() && x.status === "done");
      return { report: c ? { service: c.service, land: c.land, at: c.log.at(-1)!.at, verdict: c.pro?.verdict || undefined, sample: c.sample } : null };
    }
    if (root === "plans" && method === "GET") return plans.find((p) => p.id === id)?.shapes ?? no("این طرح پیدا نشد.");
    if (!me) return no("دوباره وارد شوید.");
    const now: User = me;
    if (root === "logout") { me = null; return {}; }
    if (root === "me") { me = Object.assign(now, body); return {}; }
    if (root === "files") { const file = (body as FormData).get("file") as File; const key = crypto.randomUUID(); files.set(key, file.name); return { id: key, name: file.name }; }
    if (root === "plans") {
      if (now.role !== "ADMIN") no("این کار فقط با مدیر است.");
      if (method === "DELETE") { plans.splice(plans.findIndex((p) => p.id === id), 1); return {}; }
      const plan = { id: crypto.randomUUID(), ...(body as { name: string; shapes: PlanShape[] }) };
      plans.push(plan);
      return { id: plan.id, name: plan.name };
    }
    if (root === "staff") {
      if (now.role !== "ADMIN") no("این کار فقط با مدیر است.");
      const input = body as Staff;
      if (method === "PATCH") { Object.assign(users.find((u) => u.id === input.id)!, { active: input.active }); return {}; }
      const phone = normalizePhone(input.phone) ?? no("شماره‌ی موبایل درست نیست.");
      const found = users.find((u) => u.phone === phone);
      if (found) Object.assign(found, { name: input.name, role: input.role }); else users.push(user(`u${users.length}`, phone, input.name, input.role));
      return {};
    }
    if (root === "cases" && !id) {
      const input = body as { service: string; land: LandRef; docs: Record<string, DocState>; note: string; parts: string[]; role?: string };
      const service = SERVICES.find((s) => s.id === input.service)!;
      const covered = enough(await land, input.land);
      const at = Date.now();
      const c: Row = {
        ...input, id: String(next++), customerId: now.id, phone: now.phone, status: screened(service.id, covered), role: service.id === "buy" ? input.role : undefined,
        docs: Object.fromEntries(Object.entries(input.docs).map(([k, d]) => [k, d.id ? { ...d, file: files.get(d.id) } : d])),
        log: [{ at, text: "درخواست ثبت شد" }, { at, text: covered ? "غربالگری خودکار: داده کافی است" : "غربالگری خودکار: داده ناکافی" }],
      };
      rows = [c, ...rows];
      return show(c, now);
    }
    const c = rows.find((x) => x.id === id && sees(x, now)) ?? no("این پرونده پیدا نشد.");
    if (!mayAct(c, now)) no("این مرحله نوبت شما نیست.");
    const after = more === "pro" ? { ...c, pro: { ...c.pro, ...(body as Partial<Pro>) } } : await act(c, body as CaseAction);
    rows = rows.map((x) => (x.id === c.id ? after : x));
    return show(after, now);
  }

  window.fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, "http://demo/");
    if (url.pathname === "/data/village.json") return Response.json(await land);
    if (!url.pathname.startsWith("/api/")) return real(input, init);
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : init?.body;
    const method = init?.method ?? "GET";
    try { const reply = await answer(url.pathname.slice(5), method, url.searchParams, body); if (method !== "GET") save(); return Response.json(reply); }
    catch (e) { if (!(e instanceof Refusal)) console.error(e); return Response.json({ error: e instanceof Refusal ? e.message : "کاری درست انجام نشد." }, { status: 400 }); }
  };
  // Nothing is stored, so there is no file to open.
  document.addEventListener("click", (e) => { if ((e.target as Element).closest?.('a[href^="/api/"]')) e.preventDefault(); }, true);
}
