import { existsSync, readFileSync } from "node:fs";
import { inIran } from "./geo";
import { bbox, crosses, ringArea, toLonLat } from "../studio/geo";
import { resolveLand, type Land, type LandRef, type Village } from "../studio/land";

export const VILLAGE_FILE = "public/data/village.json";

let cached: Village | undefined;
/** The same land layers the browser reads, so that the server judges a request by itself. */
export function village(): Village {
  if (!cached && !existsSync(VILLAGE_FILE)) throw new Error(`${VILLAGE_FILE} is missing. Run: pnpm sample`);
  return (cached ??= JSON.parse(readFileSync(VILLAGE_FILE, "utf8")) as Village);
}

/** The land a request points at, or null when there is no such land. */
export function readLand(v: Village, ref: LandRef): Land | null {
  if ("ring" in ref) {
    const { ring } = ref;
    const n = ring.length;
    if (n < 8 || n % 2 || ring[0] !== ring[n - 2] || ring[1] !== ring[n - 1]) return null;
    const [a, b, c, d] = bbox(ring);
    const [lng, lat] = toLonLat(v.x0 + (a + c) / 2, v.y0 + (b + d) / 2, v.zone);
    if (!inIran({ lat, lng }) || crosses(ring.slice(0, -2)) || ringArea(ring) < 1 || Math.max(c - a, d - b) > 20_000) return null;
  }
  return resolveLand(v, ref);
}

/** Whether the map layers cover the land, so that the first check means something. */
export const enough = (land: Land) => land.known && (!land.drawn || land.within.length > 0);
