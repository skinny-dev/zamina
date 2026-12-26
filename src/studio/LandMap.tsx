import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import type { Poly, Ring } from "./geo";
import { inPoly } from "./geo";
import type { Village } from "./land";
import { Sketch, tapOn, type Drawing, type View } from "./Sketch";
import { Callout, type Tip } from "@/studio/Callout";
import { family } from "@/studio/components/land";

export type Theme = "now" | "plan" | "value";
export type Layers = { limit: boolean; roads: boolean; power: boolean };
/** Where to look. With a box the whole of it is shown, no closer than usual. */
export type Focus = { x: number; y: number; box?: readonly [number, number, number, number]; n: number };
export type MapProps = {
  v: Village; theme: Theme; layers: Layers; selected: string[]; area: Ring | null; focus: Focus | null;
  drawing: Drawing | null; tip: Tip | null; /** The last press of a zoom button. */ zoom: { by: 1 | -1 } | null; onSelect: (code: string) => void;
};
const pt = (x: number, y: number): L.LatLngTuple => [y, x];
const ring = (r: Ring) => { const o: L.LatLngTuple[] = []; for (let i = 0; i < r.length; i += 2) o.push(pt(r[i], r[i + 1])); return o; };
const poly = (g: Poly) => g.map(ring);
/** The final colour of a theme variable. A canvas can't read light-dark() itself. */
export function css(name: string) {
  const probe = document.body.appendChild(document.createElement("i"));
  probe.style.color = `var(--${name})`;
  const colour = getComputedStyle(probe).color;
  probe.remove();
  return colour;
}
/** Changes whenever the page turns light or dark, so the map repaints. */
export function useScheme() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const q = matchMedia("(prefers-color-scheme: dark)");
    const f = () => setN((x) => x + 1);
    const o = new MutationObserver(f);
    q.addEventListener("change", f);
    o.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    return () => { q.removeEventListener("change", f); o.disconnect(); };
  }, []);
  return n;
}
export const VALUE: Record<string, string> = { کم: "v1", متوسط: "v2", زیاد: "v3" };

export function LandMap(p: MapProps) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map>(null);
  const [view, setView] = useState<View | null>(null);
  const live = useRef(p);
  live.current = p;
  const scheme = useScheme();

  useEffect(() => {
    const m = L.map(box.current!, { crs: L.CRS.Simple, preferCanvas: true, zoomControl: false, attributionControl: false, minZoom: -3, maxZoom: 4, zoomSnap: 0.25 });
    const see: View = {
      to: (x, y) => { const q = m.latLngToContainerPoint(pt(x, y)); return [q.x, q.y]; },
      from: (px, py) => { const q = m.containerPointToLatLng([px, py]); return [q.lng, q.lat]; },
      watch: (f) => { const [on, off] = [() => f(true), () => f(false)]; m.on("zoomanim", on).on("move zoom zoomend resize", off); return () => m.off("zoomanim", on).off("move zoom zoomend resize", off); },
    };
    L.control.scale({ position: "bottomleft", imperial: false }).addTo(m);
    m.fitBounds(L.latLngBounds(p.v.parcels.map((q) => pt(...q.c))));
    m.on("click", (e) => {
      const [x, y] = [e.latlng.lng, e.latlng.lat];
      if (live.current.drawing) return tapOn(see, live.current.drawing, x, y);
      live.current.onSelect(live.current.v.parcels.find((q) => inPoly(x, y, q.g))?.code ?? "");
    });
    map.current = m;
    setView(see);
    const ro = new ResizeObserver(() => m.invalidateSize({ pan: false }));
    ro.observe(box.current!);
    return () => {
      ro.disconnect();
      m.stop();
      const canvas = (m as L.Map & { _renderer?: L.Canvas })._renderer;
      // Leaflet finishes a zoom on a timer, which would otherwise fire on the removed map.
      Object.assign(m, { _animatingZoom: false });
      // Leaflet can lose track of a repaint it has asked for, and that one would run on the removed canvas.
      if (canvas) Object.assign(canvas, { _requestRedraw() {}, _clear() {}, _draw() {} });
      m.remove();
    };
  }, []);

  useEffect(() => {
    const g = L.layerGroup().addTo(map.current!);
    const line = css("edge");
    const add = (shape: Poly, fill: string, weight = 0.8) => L.polygon(poly(shape), { color: line, weight, fillColor: fill, fillOpacity: 1, interactive: false }).addTo(g);
    if (p.theme === "plan") {
      p.v.plan.forEach((z) => add(z.g, css(`u-${family(z.u)}`), 0.4));
      p.v.parcels.forEach((q) => L.polygon(poly(q.g), { color: line, weight: 0.8, fill: false, interactive: false }).addTo(g));
    } else p.v.parcels.forEach((q) => add(q.g, css(p.theme === "now" ? `u-${family(q.lu)}` : VALUE[q.val] ?? "u-public")));
    if (p.layers.roads) p.v.roads.forEach((r) => L.polyline(r.g.map(ring), { color: css("road"), weight: 2.5, interactive: false }).addTo(g));
    if (p.layers.power) p.v.power.forEach((r) => L.polyline(r.map(ring), { color: css("power"), weight: 2, dashArray: "2 6", interactive: false }).addTo(g));
    if (p.layers.limit) p.v.limit.forEach((r) => L.polygon(poly(r), { color: css("foreground"), weight: 2, dashArray: "8 6", fill: false, interactive: false }).addTo(g));
    return () => { g.remove(); };
  }, [p.v, p.theme, p.layers, scheme]);

  useEffect(() => {
    const g = L.layerGroup().addTo(map.current!);
    const style = { color: css("brand"), weight: 3, fillColor: css("brand"), fillOpacity: 0.3, interactive: false };
    const chosen = p.v.parcels.filter((x) => p.selected.includes(x.code));
    chosen.forEach((q) => L.polygon(poly(q.g), style).addTo(g));
    if (p.area) L.polygon(ring(p.area), style).addTo(g);
    return () => { g.remove(); };
  }, [p.v, p.selected, p.area, p.theme, p.layers, scheme]);

  useEffect(() => { if (p.zoom) map.current!.setZoom(map.current!.getZoom() + p.zoom.by); }, [p.zoom]);

  // Two quick taps are two corners, not a zoom.
  const drawing = !!p.drawing;
  useEffect(() => { map.current!.doubleClickZoom[drawing ? "disable" : "enable"](); }, [drawing]);

  useEffect(() => {
    if (!p.focus) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const m = map.current!;
    // On phones the details card covers the lower part of the map.
    const card = document.querySelector<HTMLElement>("[data-cover]");
    const cover = card && getComputedStyle(card).position === "absolute" ? card.offsetHeight : 0;
    const top = cover ? 110 : p.focus.box ? 200 : 60; // the controls along the top edge, and the bubble over a chosen land
    const [a, b, c, d] = p.focus.box ?? [p.focus.x, p.focus.y, p.focus.x, p.focus.y];
    const zoom = Math.min(1.5, m.getBoundsZoom([pt(a, b), pt(c, d)], false, L.point(80, Math.min(cover + top + 30, m.getSize().y - 50))));
    m.setView(m.unproject(m.project(pt(p.focus.x, p.focus.y), zoom).add([0, (cover - top) / 2]), zoom), zoom, { animate: !calm });
  }, [p.focus]);

  // Leaflet adds its own classes to the inner box, so the changing class stays on the outer one.
  return <div className={`absolute inset-0 isolate z-0${p.drawing ? " drawing" : ""}`} dir="ltr"><div ref={box} className="h-full" role="application" aria-label="نقشه‌ی زمین‌ها" />{view && p.drawing && <Sketch v={p.v} view={view} drawing={p.drawing} />}{view && p.tip && <Callout view={view} tip={p.tip} />}</div>;
}
