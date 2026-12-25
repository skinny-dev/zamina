import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { crosses, type Ring } from "@/studio/geo";
import { num, type Village } from "@/studio/land";

/** What the drawing needs from a map, whichever library draws it: local metres to pixels, back, and a call on every move. */
export type View = { to: (x: number, y: number) => [number, number]; from: (px: number, py: number) => [number, number]; watch: (f: (busy: boolean) => void) => () => void };
export type Drawing = { points: Ring; tap: (x: number, y: number, metresPerPixel: number) => void; change: (r: Ring) => void; done: () => void };

const NEAR = 12; // pixels within which a corner catches a corner of a parcel
const scale = (view: View) => { const [a, b] = [view.from(0, 0), view.from(100, 0)]; return Math.hypot(b[0] - a[0], b[1] - a[1]) / 100; };
export const tapOn = (view: View, d: Drawing, x: number, y: number) => d.tap(x, y, scale(view));

/** The nearest parcel corner if it is close enough on screen, so neighbouring lands share an exact edge. */
export function snap(v: Village, x: number, y: number, metresPerPixel: number): { x: number; y: number; caught: boolean } {
  let best = NEAR * metresPerPixel;
  let to = { x, y, caught: false };
  for (const p of v.parcels) for (const r of p.g) for (let i = 0; i < r.length; i += 2) {
    if (Math.abs(r[i] - x) > best || Math.abs(r[i + 1] - y) > best) continue;
    const d = Math.hypot(r[i] - x, r[i + 1] - y);
    if (d < best) { best = d; to = { x: r[i], y: r[i + 1], caught: true }; }
  }
  return to;
}

/** The land being drawn: draggable corners, a handle on each side that adds a corner, and side lengths. It lies over the map and lets it take every other touch. */
export function Sketch({ v, view, drawing }: { v: Village; view: View; drawing: Drawing }) {
  const svg = useRef<SVGSVGElement>(null);
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const [busy, setBusy] = useState(false);
  const [mouse, setMouse] = useState<[number, number] | null>(null);
  const [held, setHeld] = useState<{ ring: Ring; i: number } | null>(null);
  useEffect(() => view.watch((b) => { setBusy(b); redraw(); }), [view]);
  useEffect(() => {
    const box = svg.current!.parentElement!;
    const move = (e: PointerEvent) => { const r = box.getBoundingClientRect(); setMouse(e.pointerType === "mouse" && !e.buttons ? [e.clientX - r.left, e.clientY - r.top] : null); };
    const leave = () => setMouse(null);
    box.addEventListener("pointermove", move);
    box.addEventListener("pointerleave", leave);
    return () => { box.removeEventListener("pointermove", move); box.removeEventListener("pointerleave", leave); };
  }, []);

  const ring = held?.ring ?? drawing.points;
  const at: [number, number][] = [];
  for (let i = 0; i < ring.length; i += 2) at.push(view.to(ring[i], ring[i + 1]));
  const enough = at.length > 2;
  const bad = useMemo(() => crosses(ring), [ring]);
  const next = useMemo(() => { if (!mouse || held) return null; const s = snap(v, ...view.from(...mouse), scale(view)); return { at: s.caught ? view.to(s.x, s.y) : mouse, caught: s.caught }; }, [mouse, held, v, view]);

  /** Follows one finger or the mouse from the press to the release. `base` already holds the corner being moved. */
  const hold = (e: React.PointerEvent, base: Ring, i: number, fresh: boolean) => {
    e.preventDefault(); e.stopPropagation();
    const [cx, cy] = view.to(base[i * 2], base[i * 2 + 1]);
    const [sx, sy, id] = [e.clientX, e.clientY, e.pointerId];
    let now = base, moved = false;
    setMouse(null);
    const move = (m: PointerEvent) => {
      if (m.pointerId !== id || (!moved && Math.hypot(m.clientX - sx, m.clientY - sy) < 4)) return;
      moved = true;
      const p = snap(v, ...view.from(cx + m.clientX - sx, cy + m.clientY - sy), scale(view));
      now = base.with(i * 2, p.x).with(i * 2 + 1, p.y);
      setHeld({ ring: now, i });
    };
    const end = (m: PointerEvent) => {
      if (m.pointerId !== id) return;
      removeEventListener("pointermove", move); removeEventListener("pointerup", end); removeEventListener("pointercancel", end);
      setHeld(null);
      if (m.type === "pointercancel") return;
      if (moved || fresh) drawing.change(now);
      else if (i === 0 && enough) drawing.done(); // pressing the first corner closes the land
    };
    addEventListener("pointermove", move); addEventListener("pointerup", end); addEventListener("pointercancel", end);
  };

  const sides = at.map((a, i) => ({ a, b: at[(i + 1) % at.length], i })).slice(0, enough ? undefined : -1);
  const line = at.map((p) => p.join()).join(" ");
  return (
    <svg ref={svg} className={`sketch pointer-events-none absolute inset-0 z-500 size-full${bad ? " bad" : ""}`} style={{ visibility: busy ? "hidden" : undefined }} data-corners={at.length} role="group" aria-label="محدوده‌ی در حال رسم">
      {enough && <polygon points={line} className="shape" />}
      <polyline points={line} className="side" />
      {enough && <line x1={at.at(-1)![0]} y1={at.at(-1)![1]} x2={at[0][0]} y2={at[0][1]} className="side closing" />}
      {next && at.length > 0 && <line x1={at.at(-1)![0]} y1={at.at(-1)![1]} x2={next.at[0]} y2={next.at[1]} className="side guide" />}
      {next?.caught && <rect x={next.at[0] - 6} y={next.at[1] - 6} width={12} height={12} className="catch" />}
      {sides.map(({ a, b, i }) => {
        const size = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (size < 56) return null;
        const j = (i + 1) % at.length;
        const [mx, my] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const metres = Math.hypot(ring[j * 2] - ring[i * 2], ring[j * 2 + 1] - ring[i * 2 + 1]);
        const mid = () => { const r = [...ring]; r.splice(i * 2 + 2, 0, (ring[i * 2] + ring[j * 2]) / 2, (ring[i * 2 + 1] + ring[j * 2 + 1]) / 2); return r; };
        return (
          <g key={i}>
            <text x={mx + ((b[1] - a[1]) / size) * 22} y={my - ((b[0] - a[0]) / size) * 22}>{num(metres, metres < 20 ? 1 : 0)} م</text>
            {!held && <g className="handle" data-mid={i} onPointerDown={(e) => hold(e, mid(), i + 1, true)}><circle cx={mx} cy={my} className="hit" /><circle cx={mx} cy={my} r={4.5} className="mid" /></g>}
          </g>
        );
      })}
      {at.map(([x, y], i) => (
        <g key={i} className="handle" data-corner={i} onPointerDown={(e) => hold(e, ring, i, false)}>
          <circle cx={x} cy={y} className="hit" /><circle cx={x} cy={y} r={held?.i === i ? 9 : 7} className={i === 0 && enough && !held ? "corner first" : "corner"} />
        </g>
      ))}
    </svg>
  );
}
