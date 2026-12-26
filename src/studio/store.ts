import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import type { CaseAction } from "@/lib/cases";
import type { Role } from "@/lib/roles";
import type { Case, DocState } from "./flow";
import type { LandRef } from "./land";
import type { PlanInfo, PlanShape } from "./plan";
import type { Pro } from "./pro";

/** A request being filled in. It stays in this browser until it is sent. */
export type Draft = { stage: number; service: string; land: LandRef | null; docs: Record<string, DocState>; note: string; parts: string[]; role: string };
export type Account = { name: string; email: string; city: string; sms: boolean; saved: LandRef[]; seen: number };
export type Me = Account & { id: string; phone: string; role: Role };
export type Staff = { id: string; name: string; phone: string; role: Role; active: boolean };
/** What the server says about the signed-in person. `local` is a developer's own machine: codes are shown and payment is a demo. */
export type Session = { me: Me | null; cases: Case[]; staff: Staff[]; plans: PlanInfo[]; local: boolean };
type State = Session & { ready: boolean; offline: boolean; draft: Draft; compare: string[]; /** Lands saved before login. */ guest: LandRef[] };

const KEY = "zamina-2";
export const emptyDraft: Draft = { stage: 0, service: "buy", land: null, docs: {}, note: "", parts: [], role: "خریدار" };
const emptyAccount: Account = { name: "", email: "", city: "", sms: true, saved: [], seen: 0 };

function load(): State {
  const blank: State = { me: null, cases: [], staff: [], plans: [], local: false, ready: false, offline: false, draft: emptyDraft, compare: [], guest: [] };
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return { ...blank, draft: { ...emptyDraft, ...s?.draft }, compare: s?.compare ?? [], guest: s?.guest ?? [] };
  } catch { return blank; /* storage is optional */ }
}

let state = load();
const listeners = new Set<() => void>();
export function set(next: Partial<State>) {
  state = { ...state, ...next };
  const { draft, compare, guest } = state;
  try { localStorage.setItem(KEY, JSON.stringify({ draft, compare, guest })); } catch { /* storage is optional */ }
  listeners.forEach((f) => f());
}
const get = () => state;
export const useStore = () => useSyncExternalStore((f) => (listeners.add(f), () => listeners.delete(f)), get);

/** Calls the server. A failure carries a sentence for the person. */
export async function call<T = unknown>(path: string, method = "GET", data?: unknown, keepalive = false): Promise<T> {
  const form = data instanceof FormData;
  let reply: Response;
  try {
    reply = await fetch(`/api/${path}`, { method, keepalive, body: form ? data : data === undefined ? undefined : JSON.stringify(data), headers: form || data === undefined ? undefined : { "Content-Type": "application/json" } });
  } catch { throw new Error("به سرور وصل نشدیم. اتصال را ببینید و دوباره امتحان کنید."); }
  const answer = await reply.json().catch(() => null);
  if (reply.ok) return answer as T;
  if (reply.status === 401) void refresh();
  throw new Error(answer?.error ?? "سرور پاسخ درستی نداد. دوباره امتحان کنید.");
}
const why = (e: unknown) => (e instanceof Error ? e.message : String(e));

let last = "";
let turn = 0;
/** Brings the newest cases. An answer overtaken by a later change is dropped. */
export async function refresh() {
  const mine = ++turn;
  try {
    const s = await call<Session>("state");
    if (mine !== turn) return;
    const text = JSON.stringify(s);
    if (text === last && state.ready && !state.offline) return;
    last = text;
    set({ ...s, cases: s.cases.map(withUnsaved), ready: true, offline: false });
  } catch {
    if (mine === turn && !state.offline) set({ offline: true });
  }
}
/** Keeps the page up to date while someone looks at it, because the other side works on the same cases. */
export function watch() {
  void refresh();
  const look = () => { if (document.visibilityState === "visible") void refresh(); };
  const timer = setInterval(() => { if (state.me || !state.ready) look(); }, 10_000);
  const leave = () => { for (const id of unsaved.keys()) void savePro(id, true); };
  document.addEventListener("visibilitychange", look);
  addEventListener("pagehide", leave);
  return () => { clearInterval(timer); document.removeEventListener("visibilitychange", look); removeEventListener("pagehide", leave); };
}

const plans = new Map<string, Promise<PlanShape[]>>();
/** An added plan's shapes. They never change, so each is fetched once. */
export function planShapes(id: string): Promise<PlanShape[]> {
  const kept = plans.get(id);
  if (kept) return kept;
  const asked = call<PlanShape[]>(`plans/${id}`);
  plans.set(id, asked);
  asked.catch(() => plans.delete(id));
  return asked;
}

export const setDraft = (d: Partial<Draft>) => set({ draft: { ...state.draft, ...d } });
/** Uploads end at different times, so each one changes its own line only. */
export function setDoc(name: string, doc?: DocState) {
  const { [name]: _, ...rest } = state.draft.docs;
  setDraft({ docs: doc ? { ...rest, [name]: doc } : rest });
}
const put = (c: Case) => { turn++; last = ""; set({ cases: state.cases.some((x) => x.id === c.id) ? state.cases.map((x) => (x.id === c.id ? c : x)) : [c, ...state.cases] }); };

/** Takes a case one step on. False when the server refused, after telling the person why. */
export async function act(id: string, a: CaseAction, said?: string): Promise<boolean> {
  try {
    while (unsaved.has(id)) if (!(await savePro(id))) return false;
    put(await call<Case>(`cases/${id}/act`, "POST", a));
    if (said) toast.success(said);
    return true;
  } catch (e) {
    toast.error(why(e));
    void refresh();
    return false;
  }
}
export async function send(): Promise<Case | null> {
  const { service, land, docs, note, parts, role } = state.draft;
  try {
    const c = await call<Case>("cases", "POST", { service, land, docs: Object.fromEntries(Object.entries(docs).map(([k, d]) => [k, { have: d.have, id: d.id }])), note, parts, role });
    put(c);
    set({ draft: { ...emptyDraft, stage: 1 } });
    return c;
  } catch (e) { toast.error(why(e)); return null; }
}
/** Sends one file and answers with its id, or null after telling the person why not. */
export async function upload(file: File): Promise<{ id: string; name: string } | null> {
  const form = new FormData();
  form.append("file", file);
  try { return await call("files", "POST", form); } catch (e) { toast.error(why(e)); return null; }
}

// The expert's report is saved a moment after they stop typing.
const unsaved = new Map<string, Partial<Pro>>();
const saving = new Map<string, Promise<boolean>>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const withUnsaved = (c: Case): Case => (unsaved.has(c.id) ? { ...c, pro: { ...c.pro, ...unsaved.get(c.id) } } : c);
export const isSaving = (id: string) => unsaved.has(id);
async function savePro(id: string, leaving = false): Promise<boolean> {
  clearTimeout(timers.get(id));
  await saving.get(id); // one at a time, so an older text never lands on a newer one
  const part = unsaved.get(id);
  if (!part) return true;
  const work = (async () => {
    try {
      await call(`cases/${id}/pro`, "PUT", part, leaving);
      if (unsaved.get(id) === part) unsaved.delete(id);
      turn++; last = "";
      set({});
      return true;
    } catch (e) {
      toast.error(why(e));
      await refresh();
      // Once the case has moved on there is nothing left to save it to.
      if (!state.offline && state.cases.find((c) => c.id === id)?.status !== "work") unsaved.delete(id);
      else timers.set(id, setTimeout(() => void savePro(id), 8000));
      return false;
    }
  })();
  saving.set(id, work);
  const ok = await work;
  if (saving.get(id) === work) saving.delete(id);
  return ok;
}
export function setPro(id: string, p: Partial<Pro>) {
  unsaved.set(id, { ...unsaved.get(id), ...p });
  clearTimeout(timers.get(id));
  timers.set(id, setTimeout(() => void savePro(id), 700));
  set({ cases: state.cases.map((c) => (c.id === id ? { ...c, pro: { ...c.pro, ...p } } : c)) });
}

/** Starts an order for a land and service already chosen, so the documents come next. */
export const orderFor = (land: LandRef, service: string) => { setDraft({ land, service, stage: 3 }); location.hash = "order"; };
export const toggleCompare = (code: string) =>
  set({ compare: state.compare.includes(code) ? state.compare.filter((c) => c !== code) : [...state.compare, code] });

export const accountOf = (s: State): Account => s.me ?? { ...emptyAccount, saved: s.guest };
export async function setAccount(a: Partial<Account>): Promise<boolean> {
  if (!state.me) { if (a.saved) set({ guest: a.saved }); return true; }
  const before = state.me;
  turn++; last = "";
  set({ me: { ...before, ...a } });
  try { await call("me", "PATCH", a); return true; } catch (e) { toast.error(why(e)); if (state.me) set({ me: before }); return false; }
}
export const sameLand = (a: LandRef, b: LandRef) => JSON.stringify(a) === JSON.stringify(b);
export const toggleSaved = (land: LandRef) => {
  const { saved } = accountOf(state);
  void setAccount({ saved: saved.some((x) => sameLand(x, land)) ? saved.filter((x) => !sameLand(x, land)) : [land, ...saved] });
};

export const askCode = (phone: string) => call<{ phone: string; wait: number; code?: string }>("login", "POST", { phone });
export async function login(phone: string, code: string) {
  await call("login/verify", "POST", { phone, code });
  await refresh();
  const { me, guest, draft } = state;
  if (!me) throw new Error("ورود کامل نشد. دوباره امتحان کنید.");
  const fresh = guest.filter((g) => !me.saved.some((m) => sameLand(g, m)));
  // Uploads belong to whoever sent them, so a draft never carries them over to another account.
  set({ guest: [], draft: { ...draft, docs: {}, stage: Math.max(1, draft.stage) } });
  if (fresh.length) await setAccount({ saved: [...fresh, ...me.saved] });
}
export async function logout() {
  for (const id of unsaved.keys()) if (!(await savePro(id))) return false;
  try { await call("logout", "POST"); } catch (e) { toast.error(why(e)); return false; }
  turn++; last = "";
  set({ me: null, cases: [], staff: [], draft: emptyDraft });
  return true;
}

/** The cases this person ordered. The team also has other people's in `cases`. */
export const myCases = (s: State) => s.cases.filter((c) => c.mine);
export type Message = { at: number; text: string; case: Case };
export const messagesOf = (s: State): Message[] => myCases(s).flatMap((c) => c.log.filter((e) => e.sms).map((e) => ({ at: e.at, text: e.text, case: c }))).sort((a, b) => b.at - a.at);
export const unread = (s: State) => messagesOf(s).filter((m) => m.at > accountOf(s).seen).length;
