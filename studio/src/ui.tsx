import { useEffect, useMemo, useState, type FormEvent } from "react";
import { analyse, fa, landTitle, num, search, type Analysis, type Hit, type Land, type Village } from "./land";
import { bbox, type Poly } from "./geo";
import { NEW } from "./releases";

export const NewDot = ({ id }: { id: string }) => (NEW.has(id) ? <i className="dot" role="img" aria-label="جدید" title="جدید" /> : null);
export const toman = (n: number) => `${num(n)} تومان`;
export const date = (t: number) => new Date(t).toLocaleDateString("fa-IR", { month: "long", day: "numeric", year: "numeric" });

const FAMILY: [RegExp, string][] = [
  [/مسکونی/, "home"], [/باغ|زراعی|کمربند|سبز|حریم/, "green"], [/مسیل/, "water"], [/تجاری|پذیرایی|مختلط/, "shop"],
];
export const family = (use: string) => FAMILY.find(([r]) => r.test(use))?.[1] ?? "public";
export const FAMILIES: Record<string, string> = { home: "مسکونی", green: "باغ، زراعی و سبز", water: "مسیل", shop: "تجاری", public: "عمومی و سایر" };
export const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();

export const path = (g: Poly) => g.map((r) => { let d = ""; for (let i = 0; i < r.length; i += 2) d += `${i ? "L" : "M"}${r[i]} ${-r[i + 1]}`; return d + "Z"; }).join("");

/** The land drawn to scale among its neighbours. */
export function Plot({ v, land, pad = 45, wide = 1, tint = "plan" }: { v: Village; land: Land; pad?: number; wide?: number; tint?: "plan" | "now" }) {
  const view = useMemo(() => {
    const [a, b, c, d] = bbox(land.g[0]);
    const half = Math.max(c - a, d - b) / 2 + pad;
    const [cx, cy] = [(a + c) / 2, (b + d) / 2];
    const box = [cx - half * wide, cy - half, cx + half * wide, cy + half];
    const hit = (g: Poly) => { const q = bbox(g[0]); return q[0] < box[2] && q[2] > box[0] && q[1] < box[3] && q[3] > box[1]; };
    const shapes = tint === "plan" ? v.plan.filter((p) => hit(p.g)).map((p) => ({ g: p.g, u: p.u })) : v.parcels.filter((p) => hit(p.g)).map((p) => ({ g: p.g, u: p.lu }));
    const lines = v.power.flat().filter((r) => hit([r]));
    return { box, half, shapes, lines, edges: v.parcels.filter((p) => hit(p.g)) };
  }, [v, land, pad, wide, tint]);
  const { box, half } = view;
  const bar = half > 150 ? 100 : 20;
  return (
    <svg className="plot" viewBox={`${box[0]} ${-box[3]} ${box[2] - box[0]} ${box[3] - box[1]}`} role="img" aria-label={`نقشه‌ی ${landTitle(land)} و زمین‌های اطراف`} style={{ aspectRatio: String(wide) }}>
      {view.shapes.map((s, i) => <path key={i} d={path(s.g)} className={`u-${family(s.u)}`} />)}
      {view.edges.map((p) => <path key={p.code} d={path(p.g)} className="edge" />)}
      {view.lines.map((r, i) => <path key={i} d={path([r]).slice(0, -1)} className="power" />)}
      <path d={path(land.g)} className="mine" />
      <g className="scale" transform={`translate(${box[0] + half * 0.1} ${-box[1] - half * 0.1})`}>
        <path d={`M0 ${-half * 0.03}V0H${bar}V${-half * 0.03}`} />
        <text x={bar / 2} y={-half * 0.05} fontSize={half * 0.08}>{fa(bar)} متر</text>
      </g>
    </svg>
  );
}

export const Checks = ({ a }: { a: Analysis }) => (
  <ul className="checks">
    {a.checks.map((c) => (
      <li key={c.key} data-tone={c.tone}>
        <i aria-label={{ ok: "بدون مشکل", look: "نیاز به بررسی", stop: "هشدار" }[c.tone]} role="img" />
        <div><b>{c.title}</b><p>{c.text}</p></div>
      </li>
    ))}
  </ul>
);

export const PlanBars = ({ a }: { a: Analysis }) => (
  <div className="bars">
    {a.plan.length === 0 && <p>برای این زمین پهنه‌ای در طرح هادی ثبت نشده است.</p>}
    {a.plan.map((p) => (
      <div key={p.u}><span>{p.u}</span><i><b className={`b-${family(p.u)}`} style={{ width: `${p.share * 100}%` }} /></i><span>{num(p.share * 100)}٪</span></div>
    ))}
  </div>
);

export const useAnalysis = (v: Village, l: Land | null) => useMemo(() => (l ? analyse(v, l) : null), [v, l]);

export function Facts({ l }: { l: Land }) {
  const rows: [string, string][] = [
    ["مساحت", `${num(l.area)} متر مربع`], ["محیط", `${num(l.per)} متر`], ["وضع موجود", l.lu || "نامشخص"], ["محله", l.nb || "ثبت نشده"],
    ["دسترسی", l.road || "ثبت نشده"], ...(l.drawn ? [["قطعه‌های زیر محدوده", l.within.length ? num(l.within.length) : "هیچ"] as [string, string]] : []),
  ];
  return <dl className="facts">{rows.map(([k, x]) => <div key={k}><dt>{k}</dt><dd>{x}</dd></div>)}</dl>;
}

export function SearchBox({ v, onPick, id, hint }: { v: Village; onPick: (h: Hit) => void; id: string; hint: string }) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [miss, setMiss] = useState(false);
  const hits = useMemo(() => search(v, text), [v, text]);
  useEffect(() => setMiss(false), [text]);
  const pick = (h: Hit) => { setOpen(false); setText(h.label); onPick(h); };
  const submit = (e: FormEvent) => { e.preventDefault(); if (hits[0]) pick(hits[0]); else setMiss(true); };
  return (
    <form className="search" role="search" onSubmit={submit} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <label className="sr" htmlFor={id}>جستجوی زمین</label>
      <input id={id} value={text} placeholder={hint} autoComplete="off" onFocus={() => setOpen(true)} onChange={(e) => { setText(e.target.value); setOpen(true); }} />
      <button className="btn">پیدا کن</button>
      {open && hits.length > 0 && <ul>{hits.map((h) => <li key={h.kind + h.label}><button type="button" onClick={() => pick(h)}><b>{h.label}</b><span>{h.hint}</span></button></li>)}</ul>}
      {miss && <p role="status">چیزی پیدا نشد. شماره‌ی قطعه، نام خیابان یا مختصات را امتحان کنید.</p>}
    </form>
  );
}
