import "@neshan-maps-platform/maplibre-sdk/style.css";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import sdk from "@neshan-maps-platform/maplibre-sdk";
import { css, useScheme, VALUE, type MapProps } from "@/studio/LandMap";
import { bbox, inPoly, toLonLat, toUtm, type Poly, type Ring } from "@/studio/geo";
import type { Village } from "@/studio/land";
import { kindsOf } from "@/studio/plan";
import { SATELLITE } from "@/studio/satellite";
import { Sketch, tapOn, type View } from "@/studio/Sketch";
import { Callout } from "@/studio/Callout";
import { FAMILIES, family } from "@/studio/components/land";

type NeshanMap = InstanceType<typeof sdk.Map>;
type GeoJSONSource = InstanceType<typeof sdk.GeoJSONSource>;
type Fill = NonNullable<Extract<Parameters<NeshanMap["addLayer"]>[0], { type: "fill" }>["paint"]>["fill-color"];
type Camera = { center: [number, number]; zoom: number };
type Shape = GeoJSON.Feature;
const STYLES = "https://static.neshan.org/sdk/maplibre/styles/";
/** Neshan's answers for a missing, wrong or used-up key. */
const REFUSED = [401, 403, 480, 481, 482, 483, 484, 485];
const set = (features: Shape[]): GeoJSON.FeatureCollection => ({ type: "FeatureCollection", features });
const feature = (geometry: GeoJSON.Geometry, properties: Record<string, string> = {}): Shape => ({ type: "Feature", properties, geometry });

/** Turns the village's local metres into the map's coordinates and back. */
function frame(v: Village) {
  const at = (x: number, y: number) => toLonLat(v.x0 + x, v.y0 + y, v.zone);
  const line = (r: Ring) => { const o: [number, number][] = []; for (let i = 0; i < r.length; i += 2) o.push(at(r[i], r[i + 1])); return o; };
  const closed = (r: Ring) => { const o = line(r); const [a, b] = [o[0], o[o.length - 1]]; return a[0] === b[0] && a[1] === b[1] ? o : [...o, a]; };
  const poly = (g: Poly): GeoJSON.Polygon => ({ type: "Polygon", coordinates: g.map(closed) });
  const back = (lng: number, lat: number): [number, number] => { const [e, n] = toUtm(lat, lng, v.zone); return [e - v.x0, n - v.y0]; };
  return { at, line, poly, back };
}

/** The land layers over Neshan's street map. */
export default function NeshanMap(p: MapProps & { onFail: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const camera = useRef<Camera>(null);
  const live = useRef(p);
  live.current = p;
  const [map, setMap] = useState<NeshanMap | null>(null);
  const [view, setView] = useState<View | null>(null);
  const [lift, setLift] = useState(0);
  const scheme = useScheme();
  const dark = useMemo(() => (document.documentElement.dataset.theme ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark", [scheme]);
  const f = useMemo(() => frame(p.v), [p.v]);

  useEffect(() => {
    let done = false;
    let loaded = false;
    let made: NeshanMap | undefined;
    const fail = (why: unknown) => { if (!done) { done = true; console.error("neshan:", why); live.current.onFail(); } };
    const { v } = live.current;
    const [a, b, c, d] = bbox(v.parcels.flatMap((q) => q.c));
    try {
      made = new sdk.Map({
        container: box.current!, style: `${STYLES}${dark ? "dark" : "light"}.json`, apiKey: process.env.NEXT_PUBLIC_NESHAN_MAP_KEY!,
        ...(camera.current ?? { bounds: [f.at(a, b), f.at(c, d)], fitBoundsOptions: { padding: 24 } }),
        minZoom: 5, maxZoom: 20.5, dragRotate: false, pitchWithRotate: false, logoPosition: "bottom-right", copyRightPosition: "bottom-right",
        locale: { "Map.Title": "نقشه‌ی زمین‌ها" },
      });
    } catch (error) { fail(error); return; } // no WebGL2
    const m = made;
    // A map that never answers is as good as none.
    const wait = setTimeout(() => fail("no answer"), 15000);
    m.touchZoomRotate.disableRotation();
    m.addControl(new sdk.ScaleControl(), "bottom-left");
    const see: View = {
      to: (x, y) => { const q = m.project(f.at(x, y)); return [q.x, q.y]; },
      from: (px, py) => { const q = m.unproject([px, py]); return f.back(q.lng, q.lat); },
      watch: (call) => { const go = () => call(false); m.on("move", go); m.on("resize", go); return () => { m.off("move", go); m.off("resize", go); }; },
    };
    m.on("load", () => {
      if (done) return;
      loaded = true;
      clearTimeout(wait);
      // Land goes under the street names, so they stay readable.
      const under = m.getStyle().layers.find((l) => l.type === "symbol")?.id;
      const uses = ["match", ["get", "use"], ...Object.keys(FAMILIES).flatMap((k) => [k, css(`u-${k}`)]), ...["v1", "v2", "v3"].flatMap((k) => [k, css(k)]), css("u-public")] as unknown as Fill;
      const data = {
        now: v.parcels.map((q) => feature(f.poly(q.g), { use: family(q.lu) })), value: v.parcels.map((q) => feature(f.poly(q.g), { use: VALUE[q.val] ?? "public" })),
        plan: v.plan.map((z) => feature(f.poly(z.g), { use: family(z.u) })),
        roads: v.roads.flatMap((r) => r.g).map((r) => feature({ type: "LineString", coordinates: f.line(r) })), power: v.power.flat().map((r) => feature({ type: "LineString", coordinates: f.line(r) })),
        limit: v.limit.map((g) => feature(f.poly(g))), added: [], mine: [],
      };
      for (const [id, shapes] of Object.entries(data)) m.addSource(id, { type: "geojson", data: set(shapes) });
      m.addSource("satellite", { type: "raster", tiles: [SATELLITE.url], tileSize: 256, maxzoom: SATELLITE.closest });
      m.addLayer({ id: "satellite", type: "raster", source: "satellite", layout: { visibility: "none" } }, under);
      m.addLayer({ id: "added", type: "fill", source: "added", filter: ["==", ["geometry-type"], "Polygon"], paint: { "fill-color": ["get", "colour"], "fill-opacity": 0.6 } }, under);
      m.addLayer({ id: "added-line", type: "line", source: "added", filter: ["==", ["geometry-type"], "LineString"], paint: { "line-color": ["get", "colour"], "line-width": 3 } }, under);
      for (const id of ["now", "value", "plan"]) m.addLayer({ id, type: "fill", source: id, layout: { visibility: "none" }, paint: { "fill-color": uses, "fill-opacity": 0.6 } }, under);
      m.addLayer({ id: "edges", type: "line", source: "now", paint: { "line-color": css("muted-foreground"), "line-width": 0.8, "line-opacity": 0.7 } }, under);
      m.addLayer({ id: "roads", type: "line", source: "roads", paint: { "line-color": css("road"), "line-width": 2.5 } }, under);
      m.addLayer({ id: "power", type: "line", source: "power", paint: { "line-color": css("power"), "line-width": 2, "line-dasharray": [1, 3] } });
      m.addLayer({ id: "limit", type: "line", source: "limit", paint: { "line-color": css("foreground"), "line-width": 2, "line-dasharray": [4, 3] } });
      m.addLayer({ id: "mine", type: "fill", source: "mine", paint: { "fill-color": css("brand"), "fill-opacity": 0.3 } });
      m.addLayer({ id: "mine-line", type: "line", source: "mine", paint: { "line-color": css("brand"), "line-width": 3 } });
      setMap(m);
      setView(see);
    });
    m.on("click", ({ lngLat }) => {
      const [x, y] = f.back(lngLat.lng, lngLat.lat);
      if (live.current.drawing) return tapOn(see, live.current.drawing, x, y);
      live.current.onSelect(live.current.v.parcels.find((q) => inPoly(x, y, q.g))?.code ?? "");
    });
    m.on("moveend", () => { const c = m.getCenter(); camera.current = { center: [c.lng, c.lat], zoom: m.getZoom() }; });
    let seen = false;
    m.on("sourcedata", (e) => { if (e.sourceId === "satellite" && "tile" in e && e.tile) seen = true; });
    m.on("error", (e) => {
      if ("sourceId" in e && e.sourceId === "satellite") { if (!seen) live.current.onLost(); return; } // not Neshan's
      const { error } = e;
      const status = (error as Error & { status?: number }).status;
      // One lost tile is not a broken map; no style, or a refused key, is.
      if ((!loaded && !("sourceId" in e)) || (status && REFUSED.includes(status))) fail(error.message);
    });
    return () => { done = true; clearTimeout(wait); setMap(null); setView(null); m.remove(); };
  }, [dark, f]);

  useEffect(() => {
    if (!map) return;
    const show = (id: string, on: boolean) => map.setLayoutProperty(id, "visibility", on ? "visible" : "none");
    const photo = p.theme === "satellite";
    for (const id of ["now", "value", "plan", "satellite"]) show(id, id === p.theme);
    map.setPaintProperty("edges", "line-color", photo ? "#fff" : css("muted-foreground"));
    map.setPaintProperty("limit", "line-color", photo ? "#fff" : css("foreground"));
    for (const id of ["limit", "roads", "power"] as const) show(id, p.layers[id]);
  }, [map, p.theme, p.layers]);

  useEffect(() => {
    if (!map) return;
    const kinds = kindsOf(p.plan ?? []);
    const colours = new Map([...kinds].map(([u, name]) => [u, css(name)]));
    map.getSource<GeoJSONSource>("added")?.setData(set((p.plan ?? []).map((s) => feature(s.line ? { type: "LineString", coordinates: f.line(s.g[0]) } : f.poly(s.g), { colour: colours.get(s.u)! }))));
  }, [map, f, p.plan]);

  useEffect(() => {
    if (!map) return;
    const put = (id: string, shapes: Shape[]) => void map.getSource<GeoJSONSource>(id)?.setData(set(shapes));
    const chosen = p.v.parcels.filter((x) => p.selected.includes(x.code));
    put("mine", [...chosen.map((q) => feature(f.poly(q.g))), ...(p.area ? [feature(f.poly([p.area]))] : [])]);
  }, [map, f, p.v, p.selected, p.area]);

  useEffect(() => { if (map && p.zoom) map.easeTo({ zoom: map.getZoom() + p.zoom.by }); }, [map, p.zoom]);

  // Two quick taps are two corners, not a zoom.
  const drawing = !!p.drawing;
  useEffect(() => { map?.doubleClickZoom[drawing ? "disable" : "enable"](); }, [map, drawing]);

  useEffect(() => {
    if (!map || !p.focus) return;
    const card = document.querySelector<HTMLElement>("[data-cover]");
    const bottom = card && getComputedStyle(card).position === "absolute" ? card.offsetHeight : 0;
    const [a, b, c, d] = p.focus.box ?? [p.focus.x, p.focus.y, p.focus.x, p.focus.y];
    const top = Math.min(bottom ? 110 : p.focus.box ? 200 : 60, map.getContainer().clientHeight - bottom - 60); // the controls along the top edge, and the bubble over a chosen land
    map.fitBounds([f.at(a, b), f.at(c, d)], { maxZoom: 17.4, padding: { top, right: 40, bottom: bottom + 10, left: 40 }, duration: 600 });
  }, [map, f, p.focus]);

  // Neshan's logo must stay in view, so its corner rises above whatever lies on it.
  useLayoutEffect(() => {
    const measure = () => {
      const m = box.current!.getBoundingClientRect();
      const tops = [...document.querySelectorAll("[data-cover],[data-bottom]")].map((e) => e.getBoundingClientRect()).filter((r) => r.height && r.left < m.right && r.right > m.right - 200).map((r) => m.bottom - r.top);
      setLift(Math.max(0, ...tops));
    };
    measure();
    const o = new ResizeObserver(measure);
    o.observe(box.current!);
    document.querySelectorAll("[data-cover],[data-bottom]").forEach((e) => o.observe(e));
    return () => o.disconnect();
  }, [p.selected, p.area, p.drawing, p.theme, p.focus]);

  // The library sets its own position on the inner box, so size and changing classes stay on the outer one.
  return <div className={`neshan absolute inset-0 isolate z-0${dark ? " dark-map" : ""}${p.drawing ? " drawing" : ""}`} dir="ltr" style={{ "--lift": `${lift}px` } as React.CSSProperties}><div ref={box} className="size-full" />{view && p.drawing && <Sketch v={p.v} view={view} drawing={p.drawing} />}{view && p.tip && <Callout view={view} tip={p.tip} />}</div>;
}
