import { useEffect, useRef } from "react";
import L from "leaflet";
import type { Poly, Ring } from "./geo";
import { inPoly } from "./geo";
import type { Village } from "./land";
import { css, family } from "./ui";

export type Theme = "now" | "plan" | "value";
export type Layers = { limit: boolean; roads: boolean; power: boolean };
type Props = {
  v: Village; theme: Theme; layers: Layers; selected: string; area: Ring | null; focus: { x: number; y: number; zoom?: number; n: number } | null;
  drawing: boolean; points: Ring; onPoint: (x: number, y: number) => void; onSelect: (code: string) => void;
};
const pt = (x: number, y: number): L.LatLngTuple => [y, x];
const ring = (r: Ring) => { const o: L.LatLngTuple[] = []; for (let i = 0; i < r.length; i += 2) o.push(pt(r[i], r[i + 1])); return o; };
const poly = (g: Poly) => g.map(ring);
const VALUE: Record<string, string> = { کم: "v1", متوسط: "v2", زیاد: "v3" };

export function LandMap(p: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map>(null);
  const live = useRef(p);
  live.current = p;

  useEffect(() => {
    const m = L.map(box.current!, { crs: L.CRS.Simple, preferCanvas: true, zoomControl: false, attributionControl: false, minZoom: -3, maxZoom: 4, zoomSnap: 0.25 });
    L.control.zoom({ position: "bottomleft", zoomInTitle: "نزدیک‌تر", zoomOutTitle: "دورتر" }).addTo(m);
    L.control.scale({ position: "bottomleft", imperial: false }).addTo(m);
    m.fitBounds(L.latLngBounds(p.v.parcels.map((q) => pt(...q.c))));
    m.on("click", (e) => {
      const [x, y] = [e.latlng.lng, e.latlng.lat];
      if (live.current.drawing) return live.current.onPoint(x, y);
      live.current.onSelect(live.current.v.parcels.find((q) => inPoly(x, y, q.g))?.code ?? "");
    });
    map.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize({ pan: false }));
    ro.observe(box.current!);
    return () => {
      ro.disconnect();
      m.stop();
      // Leaflet finishes a zoom on a timer, which would otherwise fire on the removed map.
      Object.assign(m, { _animatingZoom: false });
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
    if (p.layers.limit) p.v.limit.forEach((r) => L.polygon(poly(r), { color: css("ink"), weight: 2, dashArray: "8 6", fill: false, interactive: false }).addTo(g));
    return () => { g.remove(); };
  }, [p.v, p.theme, p.layers]);

  useEffect(() => {
    const g = L.layerGroup().addTo(map.current!);
    const style = { color: css("orange"), weight: 4, fillColor: css("orange"), fillOpacity: 0.3, interactive: false };
    const q = p.v.parcels.find((x) => x.code === p.selected);
    if (q) L.polygon(poly(q.g), style).addTo(g);
    if (p.area) L.polygon(ring(p.area), style).addTo(g);
    if (p.points.length) {
      L.polyline(ring(p.points), { ...style, fill: false, dashArray: "6 6" }).addTo(g);
      ring(p.points).forEach((c) => L.circleMarker(c, { ...style, radius: 6, fillOpacity: 1, fillColor: css("card") }).addTo(g));
    }
    return () => { g.remove(); };
  }, [p.v, p.selected, p.area, p.points, p.theme, p.layers]);

  useEffect(() => {
    if (!p.focus) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Keep the land in the part of the map that the details sheet leaves free.
    const m = map.current!;
    const zoom = p.focus.zoom ?? 1.5;
    const sheet = box.current!.parentElement!.parentElement!.querySelector<HTMLElement>(".sheet");
    const full = sheet && sheet.offsetWidth >= m.getSize().x * 0.9;
    const shift: L.PointTuple = !sheet ? [0, 0] : full ? [0, sheet.offsetHeight / 2 - 50] : [sheet.offsetWidth / 2, 0];
    m.setView(m.unproject(m.project(pt(p.focus.x, p.focus.y), zoom).add(shift), zoom), zoom, { animate: !calm });
  }, [p.focus]);

  // Leaflet adds its own classes to the inner box, so the changing class stays on the outer one.
  return <div className={`landmap${p.drawing ? " drawing" : ""}`} dir="ltr"><div ref={box} role="application" aria-label="نقشه‌ی زمین‌ها" /></div>;
}
