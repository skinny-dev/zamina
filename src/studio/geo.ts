/** Geometry helpers. Rings are flat [x, y, x, y, …] lists in local metres. */
export type Ring = number[];
export type Poly = Ring[];

export const bbox = (r: Ring) => {
  let [a, b, c, d] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < r.length; i += 2) {
    a = Math.min(a, r[i]); b = Math.min(b, r[i + 1]); c = Math.max(c, r[i]); d = Math.max(d, r[i + 1]);
  }
  return [a, b, c, d] as const;
};

export function inRing(x: number, y: number, r: Ring) {
  let inside = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const [xi, yi, xj, yj] = [r[i], r[i + 1], r[j], r[j + 1]];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
export const inPoly = (x: number, y: number, p: Poly) => inRing(x, y, p[0]) && !p.slice(1).some((h) => inRing(x, y, h));

export function ringArea(r: Ring) {
  let s = 0;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) s += r[j] * r[i + 1] - r[i] * r[j + 1];
  return Math.abs(s / 2);
}
export function lineLength(r: Ring) {
  let s = 0;
  for (let i = 2; i < r.length; i += 2) s += Math.hypot(r[i] - r[i - 2], r[i + 1] - r[i - 1]);
  return s;
}

function pointToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
const cross = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);

/** Shortest distance between two lines; 0 when they cross. */
export function lineDistance(a: Ring, b: Ring) {
  let best = Infinity;
  for (let i = 2; i < a.length; i += 2) for (let j = 2; j < b.length; j += 2) {
    const [p, q, r, s, t, u, v, w] = [a[i - 2], a[i - 1], a[i], a[i + 1], b[j - 2], b[j - 1], b[j], b[j + 1]];
    if (cross(p, q, r, s, t, u) * cross(p, q, r, s, v, w) < 0 && cross(t, u, v, w, p, q) * cross(t, u, v, w, r, s) < 0) return 0;
    best = Math.min(best, pointToSegment(p, q, t, u, v, w), pointToSegment(r, s, t, u, v, w), pointToSegment(t, u, p, q, r, s), pointToSegment(v, w, p, q, r, s));
  }
  return best;
}

/** Whether two sides of a closed ring cross, so it encloses no single land. The ring's first point is not repeated. */
export function crosses(r: Ring) {
  const n = r.length / 2;
  const at = (i: number) => [r[(i % n) * 2], r[(i % n) * 2 + 1]] as const;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue; // neighbours across the closing corner
    const [a, b, c, d] = [at(i), at(i + 1), at(j), at(j + 1)];
    if (cross(...a, ...b, ...c) * cross(...a, ...b, ...d) < 0 && cross(...c, ...d, ...a) * cross(...c, ...d, ...b) < 0) return true;
  }
  return false;
}

/** Points of an even grid that fall inside the ring, about `n` of them. */
export function gridPoints(r: Ring, n = 500): [number, number][] {
  const [a, b, c, d] = bbox(r);
  const step = Math.sqrt(((c - a) * (d - b)) / n) || 1;
  const out: [number, number][] = [];
  for (let x = a + step / 2; x < c; x += step) for (let y = b + step / 2; y < d; y += step) if (inRing(x, y, r)) out.push([x, y]);
  return out;
}

/** WGS84 → UTM, for coordinate search. */
export function toUtm(lat: number, lon: number, zone: number): [number, number] {
  const [a, f, k] = [6378137, 1 / 298.257223563, 0.9996];
  const e2 = f * (2 - f), ep = e2 / (1 - e2), rad = Math.PI / 180;
  const p = lat * rad, l = (lon - (zone * 6 - 183)) * rad;
  const N = a / Math.sqrt(1 - e2 * Math.sin(p) ** 2), T = Math.tan(p) ** 2, C = ep * Math.cos(p) ** 2, A = l * Math.cos(p);
  const M = a * ((1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256) * p - ((3 * e2) / 8 + (3 * e2 ** 2) / 32 + (45 * e2 ** 3) / 1024) * Math.sin(2 * p) + ((15 * e2 ** 2) / 256 + (45 * e2 ** 3) / 1024) * Math.sin(4 * p) - ((35 * e2 ** 3) / 3072) * Math.sin(6 * p));
  return [
    k * N * (A + ((1 - T + C) * A ** 3) / 6 + ((5 - 18 * T + T * T + 72 * C - 58 * ep) * A ** 5) / 120) + 500000,
    k * (M + N * Math.tan(p) * (A * A / 2 + ((5 - T + 9 * C + 4 * C * C) * A ** 4) / 24 + ((61 - 58 * T + T * T + 600 * C - 330 * ep) * A ** 6) / 720)),
  ];
}

/** UTM (northern half) → [lon, lat] in WGS84, for drawing local shapes over an online map. */
export function toLonLat(e: number, n: number, zone: number): [number, number] {
  const [a, f, k] = [6378137, 1 / 298.257223563, 0.9996];
  const e2 = f * (2 - f), ep = e2 / (1 - e2), g = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const m = n / k / (a * (1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256));
  const p = m + ((3 * g) / 2 - (27 * g ** 3) / 32) * Math.sin(2 * m) + ((21 * g ** 2) / 16 - (55 * g ** 4) / 32) * Math.sin(4 * m) + ((151 * g ** 3) / 96) * Math.sin(6 * m);
  const w = 1 - e2 * Math.sin(p) ** 2;
  const N = a / Math.sqrt(w), R = (a * (1 - e2)) / w ** 1.5, T = Math.tan(p) ** 2, C = ep * Math.cos(p) ** 2, D = (e - 500000) / (N * k);
  const lat = p - ((N * Math.tan(p)) / R) * (D ** 2 / 2 - ((5 + 3 * T + 10 * C - 4 * C * C - 9 * ep) * D ** 4) / 24 + ((61 + 90 * T + 298 * C + 45 * T * T - 252 * ep - 3 * C * C) * D ** 6) / 720);
  const lon = (D - ((1 + 2 * T + C) * D ** 3) / 6 + ((5 - 2 * C + 28 * T - 3 * C * C + 8 * ep + 24 * T * T) * D ** 5) / 120) / Math.cos(p);
  return [zone * 6 - 183 + (lon * 180) / Math.PI, (lat * 180) / Math.PI];
}
