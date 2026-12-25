import { useSyncExternalStore } from "react";
import { step, type Action, type Case, type DocState } from "./flow";
import type { LandRef } from "./land";

export type Draft = { stage: number; phone: string; verified: boolean; service: string; land: LandRef | null; docs: Record<string, DocState>; note: string; parts: string[] };
type State = { cases: Case[]; draft: Draft; compare: string[] };

const KEY = "zamina-studio-1";
export const emptyDraft: Draft = { stage: 0, phone: "", verified: false, service: "buy", land: null, docs: {}, note: "", parts: [] };

const day = 86400000;
function samples(): Case[] {
  const now = Date.now();
  const log = (...t: string[]) => t.map((text, i) => ({ at: now - (t.length - i) * day, text }));
  const base = { phone: "09120000000", docs: {}, note: "", sample: true };
  return [
    { ...base, id: "1003", service: "buy", land: { code: "000116" }, status: "quoted", price: 4_500_000, log: log("درخواست ثبت و غربالگری شد", "گزارش کارشناسی درخواست شد", "قیمت اعلام شد") },
    { ...base, id: "1002", service: "setback", land: { code: "000120" }, status: "work", price: 6_000_000, expert: "کارشناس نمونه", log: log("درخواست ثبت و غربالگری شد", "قیمت اعلام شد", "پرداخت موفق؛ پرونده و فاکتور صادر شد", "مدارک کافی است؛ کارشناسی شروع شد") },
    { ...base, id: "1001", service: "buy", land: { code: "000100" }, status: "done", price: 4_500_000, expert: "کارشناس نمونه", track: "ZM-1405-1001", opinion: "نظر نمونه: پیش از معامله، کاربری و حریم‌های این زمین به‌صورت رسمی استعلام شود.", log: log("درخواست ثبت و غربالگری شد", "پرداخت موفق؛ پرونده و فاکتور صادر شد", "کارشناس ارشد تأیید کرد", "گزارش نهایی تحویل شد") },
  ];
}

function load(): State {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (s?.cases) return { cases: s.cases, draft: { ...emptyDraft, ...s.draft }, compare: s.compare ?? [] };
  } catch { /* storage is optional */ }
  return { cases: samples(), draft: emptyDraft, compare: [] };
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
export const nextId = () => String(Math.max(1000, ...state.cases.map((c) => +c.id)) + 1);
export const toggleCompare = (code: string) =>
  set({ compare: state.compare.includes(code) ? state.compare.filter((c) => c !== code) : [...state.compare, code].slice(-3) });
