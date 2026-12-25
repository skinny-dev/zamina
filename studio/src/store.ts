import { useSyncExternalStore } from "react";
import { step, type Action, type Case, type DocState } from "./flow";
import { samplePro, type Pro } from "./pro";
import type { LandRef } from "./land";

export type Draft = { stage: number; phone: string; verified: boolean; service: string; land: LandRef | null; docs: Record<string, DocState>; note: string; parts: string[]; role: string };
/** What belongs to one phone number. Lands saved before login sit under "" and move to the number on login. */
export type Account = { name: string; email: string; city: string; sms: boolean; saved: LandRef[]; seen: number };
type State = { cases: Case[]; draft: Draft; compare: string[]; accounts: Record<string, Account> };

const KEY = "zamina-studio-1";
export const emptyDraft: Draft = { stage: 0, phone: "", verified: false, service: "buy", land: null, docs: {}, note: "", parts: [], role: "خریدار" };
const emptyAccount: Account = { name: "", email: "", city: "", sms: true, saved: [], seen: 0 };

const day = 86400000;
function samples(): Case[] {
  const now = Date.now();
  const sms = /^(قیمت اعلام|پرداخت موفق|گزارش نهایی)/;
  const log = (...t: string[]) => t.map((text, i) => ({ at: now - (t.length - i) * day, text, sms: sms.test(text) }));
  const base = { phone: "09120000000", docs: {}, note: "", sample: true };
  return [
    { ...base, id: "1003", service: "buy", land: { code: "000116" }, status: "quoted", price: 4_500_000, log: log("درخواست ثبت و غربالگری شد", "گزارش کارشناسی درخواست شد", "قیمت اعلام شد") },
    { ...base, id: "1002", service: "buy", role: "خریدار", land: { code: "000120" }, status: "work", price: 4_500_000, docs: { "سند مالکیت یا مدرک جایگزین": { have: "yes", file: "sanad.pdf" }, "عکس از ملک و محدوده": { have: "yes", file: "zamin.jpg" }, "مشخصات ثبتی: پلاک، بخش و ناحیه": { have: "zamina" } }, expert: "کارشناس نمونه", log: log("درخواست ثبت و غربالگری شد", "قیمت اعلام شد", "پرداخت موفق؛ پرونده و فاکتور صادر شد", "مدارک کافی است؛ کارشناسی شروع شد") },
    { ...base, id: "1001", service: "buy", land: { code: "000100" }, status: "done", price: 4_500_000, expert: "کارشناس نمونه", role: "خریدار", track: "ZM-1405-1001", opinion: samplePro.summary, pro: samplePro, log: log("درخواست ثبت و غربالگری شد", "پرداخت موفق؛ پرونده و فاکتور صادر شد", "کارشناس ارشد تأیید کرد", "گزارش نهایی تحویل شد") },
  ];
}

function load(): State {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (s?.cases) {
      const fresh = samples();
      // A sample nobody has moved forward is replaced, so it picks up what newer versions add to it.
      const cases = s.cases.map((c: Case) => {
        const f = c.sample && fresh.find((x) => x.id === c.id && x.log.length === c.log.length);
        return f ? { ...f, pro: c.pro ?? f.pro, log: f.log.map((e, i) => ({ ...e, at: c.log[i].at })) } : c;
      });
      return { cases, draft: { ...emptyDraft, ...s.draft }, compare: s.compare ?? [], accounts: s.accounts ?? {} };
    }
  } catch { /* storage is optional */ }
  return { cases: samples(), draft: emptyDraft, compare: [], accounts: {} };
}

let state = load();
const listeners = new Set<() => void>();
export function set(next: Partial<State>) {
  state = { ...state, ...next };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage is optional */ }
  listeners.forEach((f) => f());
}
export const get = () => state;
export const useStore = () => useSyncExternalStore((f) => (listeners.add(f), () => listeners.delete(f)), get);
export const setDraft = (d: Partial<Draft>) => set({ draft: { ...state.draft, ...d } });
export const act = (id: string, a: Action) => set({ cases: state.cases.map((c) => (c.id === id ? step(c, a) : c)) });
export const setPro = (id: string, p: Partial<Pro>) => set({ cases: state.cases.map((c) => (c.id === id ? { ...c, pro: { ...c.pro, ...p } } : c)) });
/** Starts an order for a land and service already chosen, so the documents come next. */
export const orderFor = (land: LandRef, service: string) => { setDraft({ land, service, stage: 3 }); location.hash = "order"; };
export const nextId = () => String(Math.max(1000, ...state.cases.map((c) => +c.id)) + 1);
export const toggleCompare = (code: string) =>
  set({ compare: state.compare.includes(code) ? state.compare.filter((c) => c !== code) : [...state.compare, code] });

const owner = (s: State) => (s.draft.verified ? s.draft.phone : "");
export const accountOf = (s: State): Account => ({ ...emptyAccount, ...s.accounts[owner(s)] });
export const setAccount = (a: Partial<Account>) => set({ accounts: { ...state.accounts, [owner(state)]: { ...accountOf(state), ...a } } });
export const sameLand = (a: LandRef, b: LandRef) => JSON.stringify(a) === JSON.stringify(b);
export const toggleSaved = (land: LandRef) => {
  const { saved } = accountOf(state);
  setAccount({ saved: saved.some((x) => sameLand(x, land)) ? saved.filter((x) => !sameLand(x, land)) : [land, ...saved] });
};
export function login(phone: string) {
  const { "": guest, ...accounts } = state.accounts;
  const mine = { ...emptyAccount, ...accounts[phone] };
  const saved = [...(guest?.saved ?? []).filter((g) => !mine.saved.some((m) => sameLand(g, m))), ...mine.saved];
  set({ accounts: { ...accounts, [phone]: { ...mine, saved } }, draft: { ...state.draft, phone, verified: true, stage: Math.max(1, state.draft.stage) } });
}
export const logout = () => set({ draft: emptyDraft });
/** The cases this phone number may see, and the labelled samples. */
export const myCases = (s: State) => (s.draft.verified ? s.cases.filter((c) => c.sample || c.phone === s.draft.phone) : []);
export type Message = { at: number; text: string; case: Case };
export const messagesOf = (s: State): Message[] => myCases(s).flatMap((c) => c.log.filter((e) => e.sms).map((e) => ({ at: e.at, text: e.text, case: c }))).sort((a, b) => b.at - a.at);
export const unread = (s: State) => messagesOf(s).filter((m) => m.at > accountOf(s).seen).length;
