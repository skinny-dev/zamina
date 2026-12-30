import { useEffect, useMemo, useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowLeft, CircleAlert, CircleCheck, CircleHelp, MapPin, Navigation, Search, TriangleAlert, type LucideIcon } from "lucide-react";
import { bbox, type Poly } from "@/studio/geo";
import { analyse, fa, landTitle, num, search, toLocal, type Analysis, type Hit, type Land, type Village } from "@/studio/land";
import { INQUIRY, serviceOf } from "@/studio/flow";
import { readLandQuery } from "@/lib/land-query";
import type { Place } from "@/lib/neshan";
import { cn } from "@/studio/lib/utils";
import { NEW } from "@/studio/releases";
import { Button } from "@/studio/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/studio/components/ui/input-group";
import { Progress } from "@/studio/components/ui/progress";

export const NewDot = ({ id }: { id: string }) => (NEW.has(id) ? <i className="inline-block size-1.5 shrink-0 rounded-full bg-brand" role="img" aria-label="جدید" title="جدید" /> : null);
/** Unread messages. */
export const Count = ({ n }: { n: number }) => (n ? <span className="grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 ring-1 ring-primary-foreground text-[0.65rem] leading-none font-semibold text-primary-foreground" aria-label={`${num(n)} پیام خوانده‌نشده`}>{num(n)}</span> : null);
export const toman = (n: number) => `${num(n)} تومان`;
export const date = (t: number) => new Date(t).toLocaleDateString("fa-IR", { month: "long", day: "numeric", year: "numeric" });

const FAMILY: [RegExp, string][] = [[/مسکونی/, "home"], [/باغ|زراعی|کمربند|سبز|حریم/, "green"], [/مسیل/, "water"], [/تجاری|پذیرایی|مختلط/, "shop"]];
export const family = (use: string) => FAMILY.find(([r]) => r.test(use))?.[1] ?? "public";
export const FAMILIES: Record<string, string> = { home: "مسکونی", green: "باغ، زراعی و سبز", water: "مسیل", shop: "تجاری", public: "عمومی و سایر" };

export const path = (g: Poly) => g.map((r) => { let d = ""; for (let i = 0; i < r.length; i += 2) d += `${i ? "L" : "M"}${r[i]} ${-r[i + 1]}`; return d + "Z"; }).join("");

/** The land drawn to scale among its neighbours. */
export function Plot({ v, land, pad = 45, wide = 1, tint = "now", scale = true, className }: { v: Village; land: Land; pad?: number; wide?: number; tint?: "plan" | "now"; scale?: boolean; className?: string }) {
  const { box, half, shapes, lines, edges } = useMemo(() => {
    const [a, b, c, d] = bbox(land.g[0]);
    const half = Math.max((c - a) / wide, d - b) / 2 + pad;
    const [cx, cy] = [(a + c) / 2, (b + d) / 2];
    const box = [cx - half * wide, cy - half, cx + half * wide, cy + half];
    const hit = (g: Poly) => { const q = bbox(g[0]); return q[0] < box[2] && q[2] > box[0] && q[1] < box[3] && q[3] > box[1]; };
    const edges = v.parcels.filter((p) => hit(p.g));
    return { box, half, edges, shapes: tint === "plan" ? v.plan.filter((p) => hit(p.g)) : edges.map((p) => ({ g: p.g, u: p.lu })), lines: v.power.flat().filter((r) => hit([r])) };
  }, [v, land, pad, wide, tint]);
  const bar = half > 150 ? 100 : 20;
  return (
    <svg className={cn("plot block w-full rounded-md bg-map", className)} viewBox={`${box[0]} ${-box[3]} ${box[2] - box[0]} ${box[3] - box[1]}`} preserveAspectRatio="xMidYMid slice" role="img" aria-label={`نقشه‌ی ${landTitle(land)} و زمین‌های اطراف`} style={{ aspectRatio: String(wide) }}>
      {shapes.map((s, i) => <path key={i} d={path(s.g)} className={`u-${family(s.u)}`} />)}
      {edges.map((p) => <path key={p.code} d={path(p.g)} className="edge" />)}
      {lines.map((r, i) => <path key={i} d={path([r]).slice(0, -1)} className="power" />)}
      <path d={path(land.g)} className="mine" />
      {scale && (
        <g transform={`translate(${box[0] + half * 0.1} ${-box[1] - half * 0.1})`}>
          <path className="bar" d={`M0 ${-half * 0.03}V0H${bar}V${-half * 0.03}`} />
          <text x={bar / 2} y={-half * 0.05} fontSize={half * 0.07}>{fa(bar)} متر</text>
        </g>
      )}
    </svg>
  );
}

export const TONE = { ok: [CircleCheck, "text-ok", "بدون مشکل"], look: [TriangleAlert, "text-warn", "نیاز به بررسی"], stop: [CircleAlert, "text-destructive", "هشدار"], none: [CircleHelp, "text-muted-foreground", "بدون داده"] } as const;

/** With `onAsk`, every warning links to the service that answers it. */
export const Checks = ({ a, onAsk }: { a: Analysis; onAsk?: (service: string) => void }) => (
  <ul className="divide-y">
    {a.checks.map((c) => {
      const [Icon, colour, label] = TONE[c.tone];
      return (
        <li key={c.key} className="flex gap-3 py-3 first:pt-0 last:pb-0">
          <Icon className={cn("mt-0.5 size-4 shrink-0", colour)} aria-label={label} />
          <div className="grid gap-0.5"><span className="text-sm font-medium">{c.title}</span><span className="text-sm text-muted-foreground">{c.text}</span>
            {onAsk && INQUIRY[c.key] && c.tone !== "ok" && <Button variant="link" size="sm" className="w-fit px-0!" onClick={() => onAsk(INQUIRY[c.key])}>{serviceOf(INQUIRY[c.key]).name} با کارشناس<ArrowLeft /><NewDot id="ask" /></Button>}</div>
        </li>
      );
    })}
  </ul>
);

export const PlanBars = ({ a }: { a: Analysis }) => (
  <div className="grid gap-4">
    {a.plan.length === 0 && <p className="text-sm text-muted-foreground">{a.checks[0]?.tone === "none" ? "از این زمین داده نداریم؛ طرح هادی آن بررسی نشده است." : "برای این زمین پهنه‌ای در طرح هادی ثبت نشده است."}</p>}
    {a.plan.map((p) => (
      <div key={p.u} className="grid gap-2">
        <div className="flex justify-between text-sm"><span>{p.u}</span><span className="text-muted-foreground">{num(p.share * 100)}٪</span></div>
        <Progress value={p.share * 100} aria-label={p.u} />
      </div>
    ))}
  </div>
);

export const useAnalysis = (v: Village, l: Land | null) => useMemo(() => (l ? analyse(v, l) : null), [v, l]);

export const Rows = ({ rows }: { rows: [string, React.ReactNode][] }) => (
  <dl className="divide-y text-sm">{rows.map(([k, x]) => <div key={k} className="flex justify-between gap-6 py-2.5 first:pt-0 last:pb-0"><dt className="shrink-0 text-muted-foreground">{k}</dt><dd className="text-end font-medium">{x}</dd></div>)}</dl>
);
export const Facts = ({ l }: { l: Land }) => (
  <Rows rows={[
    ["مساحت", `${num(l.area)} متر مربع`], ["محیط", `${num(l.per)} متر`], ["وضع موجود", l.lu || "نامشخص"], ["محله", l.nb || "ثبت نشده"], ["دسترسی", l.road || "ثبت نشده"],
    ...(l.drawn ? [["قطعه‌های زیر محدوده", l.within.length ? num(l.within.length) : "هیچ"] as [string, string]] : []),
  ]} />
);

/** Neshan's street map is set up, so the map reaches beyond the village and place names are worth finding. */
export const STREETS = !!process.env.NEXT_PUBLIC_NESHAN_MAP_KEY;
const PLACES: Record<string, string> = { "no-key": "جستجوی نام محل وصل نیست. NESHAN_API_KEY را در .env.local بگذارید و برنامه را دوباره اجرا کنید.", "bad-key": "نشان کلید جستجو را نپذیرفت.", limit: "جستجوها زیاد شد. یک دقیقه‌ی دیگر دوباره بزنید." };

/** Towns, streets and places by name, from Neshan, a moment after typing stops. */
function usePlaces(v: Village, text: string, on: boolean): { hits: Hit[]; note: string; busy: boolean } {
  const [reply, setReply] = useState<{ term: string; hits: Hit[]; note: string } | null>(null);
  const read = on ? readLandQuery(text) : null;
  const term = read?.kind === "text" && read.text.length > 1 && !/^\d+$/.test(read.text) ? read.text : "";
  useEffect(() => {
    if (!term) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const [lat, lng] = v.parcels[0].ll;
        const answer = await fetch(`/api/places?${new URLSearchParams({ term, lat: String(lat), lng: String(lng) })}`, { signal: stop.signal });
        const body = await answer.json() as { places?: Place[]; error?: string };
        const hits = (body.places ?? []).map((p): Hit => { const [x, y] = toLocal(v, p.lat, p.lng); return { kind: "place", label: p.title, hint: p.detail, x, y, far: true }; });
        setReply({ term, hits, note: answer.ok ? "" : (PLACES[body.error ?? ""] ?? "جستجوی نام محل انجام نشد.") });
      } catch { if (!stop.signal.aborted) setReply({ term, hits: [], note: "جستجوی نام محل انجام نشد." }); }
    }, 350);
    return () => { clearTimeout(timer); stop.abort(); };
  }, [term, v]);
  return term && reply?.term === term ? { ...reply, busy: false } : { hits: [], note: "", busy: !!term };
}

export function SearchBox({ v, onPick, id, hint, streets = STREETS, plain = false, className }: { /** Without the button; Enter searches. */ plain?: boolean;  v: Village; onPick: (h: Hit) => void; id: string; hint: string; streets?: boolean; className?: string }) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [miss, setMiss] = useState(false);
  const [at, setAt] = useState(-1); // the result under the arrow keys
  const places = usePlaces(v, text, streets && open);
  const near = useMemo(() => search(v, text), [v, text]);
  const hits = [...near, ...places.hits];
  const pick = (h: Hit) => { setOpen(false); setAt(-1); setText(h.label); onPick(h); };
  const submit = (e: FormEvent) => { e.preventDefault(); const h = hits[at] ?? hits[0]; if (h) pick(h); else if (!places.busy) setMiss(true); };
  const shown = open && !miss && hits.length > 0;
  const move = (e: KeyboardEvent) => {
    if (e.key === "Escape" && (open || miss)) { setOpen(false); setMiss(false); setAt(-1); }
    else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && hits.length) {
      e.preventDefault(); setOpen(true); setMiss(false);
      const n = e.key === "ArrowDown" ? (at + 1) % hits.length : at < 1 ? hits.length - 1 : at - 1;
      setAt(n); document.getElementById(`${id}-${n}`)?.scrollIntoView({ block: "nearest" });
    }
  };
  return (
    <form className={cn("relative flex gap-2", className)} role="search" onSubmit={submit} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <InputGroup className={cn("flex-1", plain && "border-border shadow-lift")}>
        <InputGroupAddon><Search /></InputGroupAddon>
        <InputGroupInput id={id} aria-label="جستجوی زمین" role="combobox" aria-autocomplete="list" aria-expanded={shown} aria-controls={`${id}-list`} aria-activedescendant={shown && at >= 0 ? `${id}-${at}` : undefined} onKeyDown={move} value={text} placeholder={hint} autoComplete="off" onFocus={() => setOpen(true)} onChange={(e) => { setText(e.target.value); setAt(-1); setMiss(false); setOpen(true); }} />
      </InputGroup>
      {!plain && <Button type="submit" variant="cta">جستجو</Button>}
      <p role="status" className="sr-only">{shown && text.trim() ? `${num(hits.length)} نتیجه. با کلیدهای بالا و پایین انتخاب کنید.` : ""}</p>
      {(open && (hits.length > 0 || places.note) || miss) && (
        <div className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
          {miss ? <p role="status" className="px-2 py-3 text-sm text-muted-foreground">چیزی پیدا نشد. شماره‌ی قطعه، نام خیابان یا مختصات را امتحان کنید.</p>
            : hits.length > 0 && <div role="listbox" id={`${id}-list`} aria-label="نتیجه‌ها">{hits.map((h, i) => (
              <button key={i} id={`${id}-${i}`} type="button" role="option" aria-selected={i === at} tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(h)} className="aria-selected:bg-accent flex min-h-10 w-full items-center gap-2 rounded-sm px-2 text-start text-sm outline-none hover:bg-accent focus-visible:bg-accent">
                {h.kind === "place" ? <Navigation className="size-4 text-muted-foreground" /> : <MapPin className="size-4 text-muted-foreground" />}
                <span className="flex shrink-0 items-center gap-1.5 font-medium">{h.label}{h.far && <NewDot id="place" />}</span><span className="ms-auto truncate text-xs text-muted-foreground">{h.hint}</span>
              </button>
            ))}</div>}
          {!miss && places.note && <p role="status" className="px-2 py-3 text-sm text-muted-foreground">{places.note}</p>}
        </div>
      )}
    </form>
  );
}

/** The icon beside a page title. */
export const Tile = ({ icon: Icon }: { icon: LucideIcon }) => <span className="grid size-12 shrink-0 place-items-center rounded-md bg-tile print:hidden"><Icon className="size-6" /></span>;

export const Page = ({ title, text, icon, action, children, className }: { title: React.ReactNode; icon?: LucideIcon; text?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string }) => (
  <div data-page className={cn("mx-auto grid w-full max-w-6xl 2xl:max-w-[88rem] grid-cols-[minmax(0,1fr)] gap-6 px-4 py-8 md:px-6 md:py-10", className)}>
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 gap-4">{icon && <Tile icon={icon} />}<div className="grid min-w-0 content-center gap-0.5"><h1 className="text-[1.6rem] leading-10 font-bold">{title}</h1>{text && <p className="text-sm leading-6 font-medium text-muted-foreground">{text}</p>}</div></div>
      {action}
    </div>
    {children}
  </div>
);
