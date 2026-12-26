import { inIran, normalizeText, utmToPoint, type Point } from "./geo";

export type Located = Point & { zone?: number };
export type LandQuery =
  | { kind: "empty" }
  | { kind: "points"; points: Located[] }
  | { kind: "outside" }
  | { kind: "short-link" }
  /** Deed and postal numbers: there is no open source that turns them into a place. */
  | { kind: "record" }
  | { kind: "text"; text: string };

const NUM = String.raw`(-?\d{1,3}(?:\.\d+)?)`;
const LINK_PAIRS = [
  new RegExp(`!3d${NUM}!4d${NUM}`),
  new RegExp(`[?&](?:q|query|ll|destination|daddr)=(?:loc:)?${NUM},\\s*${NUM}`),
  new RegExp(`@${NUM},${NUM}`),
];
/** The four UTM zones that cover Iran. */
const ZONES = [38, 39, 40, 41];

function fromPoints(points: Located[]): LandQuery {
  const inside = points.filter(inIran);
  return inside.length ? { kind: "points", points: inside } : { kind: "outside" };
}

/** In Iran latitude (25–40) and longitude (44–64) never overlap, so either order is safe to read. */
const pair = (a: number, b: number): LandQuery =>
  fromPoints([inIran({ lat: a, lng: b }) ? { lat: a, lng: b } : { lat: b, lng: a }]);

function readLink(url: string): LandQuery {
  let link = url;
  try {
    link = decodeURIComponent(url);
  } catch {
    // Keep the raw text: a broken escape does not stop us from finding the numbers.
  }
  for (const pattern of LINK_PAIRS) {
    const hit = pattern.exec(link);
    if (hit) return pair(Number(hit[1]), Number(hit[2]));
  }
  return { kind: "short-link" };
}

function readDms(text: string): LandQuery | null {
  const parts = [...text.matchAll(/(\d{1,3})\s*°\s*(\d{1,2})\s*['′’]\s*(?:(\d{1,2}(?:\.\d+)?)\s*(?:["″”]|''))?/g)];
  if (parts.length !== 2) return null;
  const [a, b] = parts.map((m) => Number(m[1]) + Number(m[2]) / 60 + Number(m[3] ?? 0) / 3600);
  return pair(a!, b!);
}

function readUtm(text: string): LandQuery | null {
  const zone = /(?:zone|زون)\s*:?\s*(\d{2})/i.exec(text)?.[1] ?? /^(3[89]|4[01])\s*[A-Z]?\s+\d{6}/i.exec(text)?.[1];
  const east = /(?<![\d.])(\d{6}(?:\.\d+)?)(?![\d.])/.exec(text);
  const north = /(?<![\d.])(\d{7}(?:\.\d+)?)(?![\d.])/.exec(text);
  if (!east || !north) return null;
  const zones = zone ? [Number(zone)] : ZONES;
  return fromPoints(zones.map((z) => ({ ...utmToPoint(z, Number(east[1]), Number(north[1])), zone: z })));
}

export function readLandQuery(input: string): LandQuery {
  const text = normalizeText(input);
  if (!text) return { kind: "empty" };
  if (/^(https?:\/\/|www\.|maps\.|goo\.gl)/i.test(text)) return readLink(text);

  const numbers = text.replace(/٫/g, ".").replace(/[،;]/g, ",");
  const special = readDms(numbers) ?? readUtm(numbers);
  if (special) return special;

  const plain = numbers.replace(/°|[NE]\b|عرض|طول|جغرافیایی|lat(itude)?|lng|lon(gitude)?|[:=()]/gi, " ").trim();
  const decimal = /^(-?\d{1,3}\.\d+)\s*[,\s]\s*(-?\d{1,3}\.\d+)$/.exec(plain);
  if (decimal) return pair(Number(decimal[1]), Number(decimal[2]));

  if (/پلاک ثبتی|کد ?پستی|شماره سند|^(پلاک|قطعه) ?\d/.test(text) || /^\d+ ?\/ ?\d+$/.test(text) || /^\d{5}-?\d{5}$/.test(text)) {
    return { kind: "record" };
  }
  return { kind: "text", text };
}
