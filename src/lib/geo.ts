export type Point = { lat: number; lng: number };

export const toLatinDigits = (text: string) =>
  text.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));

/** One spelling for what people type in different ways: Arabic letters, half-spaces, digits. */
export const normalizeText = (text: string) =>
  toLatinDigits(text).replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/[\u200c\s]+/g, " ").trim();

/** A box around Iran, a little wider than the border. */
export const IRAN = { south: 24.5, west: 43.5, north: 40.2, east: 63.8 };
export const inIran = ({ lat, lng }: Point) => lat >= IRAN.south && lat <= IRAN.north && lng >= IRAN.west && lng <= IRAN.east;

export const formatPoint = ({ lat, lng }: Point) => `${lat.toFixed(6)}, ${lng.toFixed(6)}`;

/** WGS84 / UTM north to degrees (Snyder's series, good to well under a metre inside a zone). */
export function utmToPoint(zone: number, easting: number, northing: number): Point {
  const a = 6378137;
  const f = 1 / 298.257223563;
  const k0 = 0.9996;
  const e2 = f * (2 - f);
  const ep2 = e2 / (1 - e2);
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const mu = northing / k0 / (a * (1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256));
  const p =
    mu +
    ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) +
    ((21 * e1 ** 2) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu) +
    ((151 * e1 ** 3) / 96) * Math.sin(6 * mu) +
    ((1097 * e1 ** 4) / 512) * Math.sin(8 * mu);
  const c = ep2 * Math.cos(p) ** 2;
  const t = Math.tan(p) ** 2;
  const s = 1 - e2 * Math.sin(p) ** 2;
  const n = a / Math.sqrt(s);
  const r = (a * (1 - e2)) / s ** 1.5;
  const d = (easting - 500000) / (n * k0);
  const lat =
    p -
    ((n * Math.tan(p)) / r) *
      (d ** 2 / 2 -
        ((5 + 3 * t + 10 * c - 4 * c ** 2 - 9 * ep2) * d ** 4) / 24 +
        ((61 + 90 * t + 298 * c + 45 * t ** 2 - 252 * ep2 - 3 * c ** 2) * d ** 6) / 720);
  const lng =
    (d - ((1 + 2 * t + c) * d ** 3) / 6 + ((5 - 2 * c + 28 * t - 3 * c ** 2 + 8 * ep2 + 24 * t ** 2) * d ** 5) / 120) / Math.cos(p);
  const deg = 180 / Math.PI;
  return { lat: lat * deg, lng: zone * 6 - 183 + lng * deg };
}
