import { useEffect, useMemo, useState } from "react";
import { LandMap, type Layers, type Theme } from "../LandMap";
import { analyse, landTitle, num, resolveLand, type Hit, type Land, type Village } from "../land";
import { Checks, Facts, FAMILIES, NewDot, PlanBars, SearchBox, useAnalysis } from "../ui";
import { setDraft, toggleCompare, useStore } from "../store";
import { ringArea, type Ring } from "../geo";

const THEMES: [Theme, string][] = [["now", "وضع موجود"], ["plan", "طرح هادی"], ["value", "ارزش در طرح"]];
const LAYERS: [keyof Layers, string][] = [["limit", "محدوده"], ["roads", "معابر"], ["power", "خط برق"]];
const TABS = [["checks", "بررسی اولیه"], ["plan", "طرح"], ["facts", "مشخصات"]] as const;
const VALUES = [["v1", "کم"], ["v2", "متوسط"], ["v3", "زیاد"]];

export function MapPage({ v, code }: { v: Village; code: string }) {
  const { compare } = useStore();
  const [theme, setTheme] = useState<Theme>("now");
  const [layers, setLayers] = useState<Layers>({ limit: true, roads: false, power: false });
  const [focus, setFocus] = useState<{ x: number; y: number; zoom?: number; n: number } | null>(null);
  const [drawing, setDrawing] = useState(location.hash === "#map-draw");
  const [points, setPoints] = useState<Ring>([]);
  const [area, setArea] = useState<Ring | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("checks");
  const [open, setOpen] = useState(true);
  const [comparing, setComparing] = useState(false);

  const land = useMemo<Land | null>(() => (area ? resolveLand(v, { ring: area }) : code ? resolveLand(v, { code }) : null), [v, code, area]);
  const a = useAnalysis(v, land);

  useEffect(() => {
    const at = location.hash.match(/^#map-(-?\d+)x(-?\d+)$/);
    if (at) setFocus({ x: +at[1], y: +at[2], n: Date.now() });
  }, []);
  useEffect(() => {
    if (!code) return;
    setArea(null); setDrawing(false); setPoints([]); setOpen(true); setComparing(false);
    const p = v.parcels.find((q) => q.code === code);
    if (p) setFocus({ x: p.c[0], y: p.c[1], n: Date.now() });
  }, [code, v]);

  const select = (c: string) => { if (!c) return; setArea(null); location.hash = `p-${c}`; };
  const pick = (h: Hit) => { if (h.code) select(h.code); else setFocus({ x: h.x, y: h.y, n: Date.now() }); };
  const startDraw = () => { setArea(null); setPoints([]); setDrawing(true); setComparing(false); if (code) location.hash = "map"; };
  const finish = () => { setArea([...points, points[0], points[1]]); setPoints([]); setDrawing(false); setOpen(true); };
  const order = () => { setDraft({ land: area ? { ring: area } : { code }, stage: 0 }); location.hash = "order"; };
  const rows = comparing ? compare.map((c) => resolveLand(v, { code: c })).filter((l): l is Land => !!l).map((l) => ({ l, a: analyse(v, l) })) : [];

  return (
    <div className="mapwrap">
      <LandMap v={v} theme={theme} layers={layers} selected={area ? "" : code} area={area} focus={focus} drawing={drawing} points={points}
        onPoint={(x, y) => setPoints((p) => [...p, x, y])} onSelect={select} />

      <div className="maptools">
        <SearchBox v={v} id="map-search" onPick={pick} hint="شماره‌ی قطعه، خیابان، مختصات" />
        <div className="chips">
          <div className="seg" role="group" aria-label="رنگ نقشه">{THEMES.map(([id, t]) => <button key={id} aria-pressed={theme === id} onClick={() => setTheme(id)}>{t}</button>)}</div>
          {LAYERS.map(([id, t]) => <button key={id} className="chip" aria-pressed={layers[id]} onClick={() => setLayers({ ...layers, [id]: !layers[id] })}>{t}</button>)}
          <button className="chip" aria-pressed={drawing} onClick={drawing ? () => { setDrawing(false); setPoints([]); } : startDraw}>رسم محدوده<NewDot id="draw" /></button>
          {compare.length > 0 && <button className="chip" aria-pressed={comparing} onClick={() => { setComparing(!comparing); setOpen(true); }}>مقایسه ({num(compare.length)})<NewDot id="compare" /></button>}
        </div>
      </div>

      <ul className="legend">
        {theme === "value" ? VALUES.map(([k, t]) => <li key={k}><i className={`b-${k}`} />{t}</li>) : Object.entries(FAMILIES).map(([k, t]) => <li key={k}><i className={`b-${k}`} />{t}</li>)}
      </ul>

      {drawing && (
        <div className="drawbar" role="status">
          <span>{points.length < 6 ? "روی گوشه‌های زمین بزنید؛ دست‌کم سه گوشه." : `${num(points.length / 2)} گوشه، ${num(ringArea(points))} متر مربع`}</span>
          <button className="btn line small" disabled={!points.length} onClick={() => setPoints(points.slice(0, -2))}>حذف آخری</button>
          <button className="btn small" disabled={points.length < 6} onClick={finish}>پایان رسم</button>
        </div>
      )}

      {comparing && rows.length > 0 ? (
        <aside className={`sheet${open ? "" : " shut"}`}>
          <button className="grip" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? "کوچک کردن" : "باز کردن"}</button>
          <h2>مقایسه‌ی زمین‌ها</h2>
          {rows.map(({ l, a }) => (
            <div className="cmp" key={l.code}>
              <a href={`#p-${l.code}`} onClick={() => setComparing(false)}><b>{landTitle(l)}</b></a>
              <button className="link" onClick={() => toggleCompare(l.code)}>حذف</button>
              <p>{num(l.area)} متر، {l.lu}، {a.plan[0] ? `${num(a.plan[0].share * 100)}٪ ${a.plan[0].u} در طرح` : "بدون پهنه در طرح"}</p>
              <ul className="marks">{a.checks.map((c) => <li key={c.key} data-tone={c.tone}><i />{c.title}</li>)}</ul>
            </div>
          ))}
          {rows.length < 2 && <p>برای مقایسه، زمین دیگری را هم از نقشه انتخاب و اضافه کنید.</p>}
        </aside>
      ) : land && a ? (
        <aside className={`sheet${open ? "" : " shut"}`}>
          <button className="grip" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? "کوچک کردن" : "باز کردن"}</button>
          <h2>{landTitle(land)}</h2>
          <p className="sub">{num(land.area)} متر مربع، {land.nb || v.name}</p>
          <div className="seg" role="group" aria-label="اطلاعات زمین">{TABS.map(([id, t]) => <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>{t}</button>)}</div>
          {tab === "checks" ? <Checks a={a} /> : tab === "plan" ? <PlanBars a={a} /> : <Facts l={land} />}
          <div className="do">
            <button className="btn" onClick={order}>ثبت درخواست برای این زمین</button>
            {!land.drawn && <button className="btn line" onClick={() => toggleCompare(land.code)}>{compare.includes(land.code) ? "حذف از مقایسه" : "افزودن به مقایسه"}</button>}
          </div>
        </aside>
      ) : !drawing && <p className="tip">روی یک زمین بزنید تا بررسی اولیه‌اش باز شود.</p>}
    </div>
  );
}
