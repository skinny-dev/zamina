import type { Feature, FeatureCollection, Geometry, Position } from "geojson";
import type { PlanShape } from "./plan";
import { toLocal, type Village } from "./land";

/** Why a file can't become a plan, in words for the person. */
export class PlanFileError extends Error {}

/** Reads a GeoJSON, KML or zipped shapefile. The readers load only when they are needed. */
export async function readPlanFile(file: File): Promise<Feature[]> {
  const kind = file.name.split(".").pop()!.toLowerCase();
  let found: FeatureCollection[];
  try {
    if (kind === "zip") {
      const read = (await import("shpjs")).default;
      found = [await read(await file.arrayBuffer())].flat();
    } else if (kind === "kml") {
      const { kml } = await import("@tmcw/togeojson");
      found = [kml(new DOMParser().parseFromString(await file.text(), "text/xml")) as FeatureCollection];
    } else if (kind === "geojson" || kind === "json") found = [JSON.parse(await file.text()) as FeatureCollection];
    else throw new PlanFileError("این نوع فایل خوانده نمی‌شود. فایل GeoJSON، KML یا ZIP شیپ‌فایل بدهید.");
  } catch (e) {
    if (e instanceof PlanFileError) throw e;
    throw new PlanFileError("فایل باز نشد. شاید خراب باشد یا شیپ‌فایل کامل نباشد.");
  }
  if (found.length > 1) throw new PlanFileError("در این ZIP چند لایه هست. هر لایه را جدا اضافه کنید.");
  const features = (found[0]?.features ?? []).filter((f) => f?.geometry && pieces(f.geometry).length);
  if (!features.length) throw new PlanFileError("در این فایل پهنه یا خطی پیدا نشد.");
  return features;
}

type Piece = { rings: Position[][]; line: boolean };
function pieces(g: Geometry): Piece[] {
  switch (g.type) {
    case "Polygon": return [{ rings: g.coordinates, line: false }];
    case "MultiPolygon": return g.coordinates.map((rings) => ({ rings, line: false }));
    case "LineString": return [{ rings: [g.coordinates], line: true }];
    case "MultiLineString": return g.coordinates.map((r) => ({ rings: [r], line: true }));
    case "GeometryCollection": return g.geometries.flatMap(pieces);
    default: return []; // points have no place in a plan
  }
}

const text = (x: unknown) => (typeof x === "string" || typeof x === "number" ? String(x).trim().slice(0, 80) : "");
const LIKELY = /کاربری|پهنه|landuse|land_use|karbari|zone|^use|type|نوع/i;
/** The columns that can colour the plan, the likeliest first. A column that differs in every shape tells nothing. */
export function columnsOf(features: Feature[]): string[] {
  const values = new Map<string, Set<string>>();
  for (const f of features) for (const [k, x] of Object.entries(f.properties ?? {})) if (text(x)) values.set(k, (values.get(k) ?? new Set()).add(text(x)));
  return [...values].filter(([, s]) => s.size > 1 && s.size <= Math.max(12, features.length / 3)).map(([k]) => k).sort((a, b) => +LIKELY.test(b) - +LIKELY.test(a)).slice(0, 12);
}

/** Brings the shapes into the village's metres. Without a column every shape is of one kind, named `name`. */
export function toShapes(v: Village, features: Feature[], column: string, name: string): PlanShape[] {
  // Numbers too large for degrees are UTM metres, and the map's own zone is the likely one.
  const at = ([x, y]: Position): [number, number] => (Math.abs(x) > 180 || Math.abs(y) > 90 ? [x - v.x0, y - v.y0] : toLocal(v, y, x));
  const flat = (r: Position[]) => r.flatMap((p) => at(p).map((n) => Math.round(n * 10) / 10));
  const shapes = features.flatMap((f) => pieces(f.geometry).map(({ rings, line }): PlanShape => ({ u: (column && text(f.properties?.[column])) || (column ? "نامشخص" : name), g: rings.map(flat), ...(line && { line }) })))
    .filter((s) => s.g[0]?.length >= (s.line ? 4 : 6) && s.g.every((r) => r.every(Number.isFinite)));
  const [cx, cy] = v.parcels[0].c;
  if (!shapes.some((s) => Math.hypot(s.g[0][0] - cx, s.g[0][1] - cy) < 30_000)) throw new PlanFileError(`این طرح روی نقشه‌ی ${v.name} نمی‌افتد. سیستم مختصات فایل را ببینید؛ WGS84 یا UTM زون ${v.zone.toLocaleString("fa-IR")} باشد.`);
  return shapes;
}
