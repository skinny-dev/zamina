import { readLandQuery } from "../lib/land-query";
import { bbox, gridPoints, inPoly, lineDistance, lineLength, ringArea, toUtm, type Poly, type Ring } from "./geo";

export type Parcel = {
  code: string; g: Poly; c: [number, number]; ll: [number, number]; area: number; per: number; lu: string; pu: string;
  road: string; nb: string; val: string; pr: string; rw: number; rc: string; rd: number; fac: Record<string, number>;
};
export type Village = {
  name: string; sample: boolean; x0: number; y0: number; zone: number; parcels: Parcel[]; limit: Poly[];
  roads: { n: string; w: number; g: Ring[] }[]; power: Ring[][]; plan: { u: string; s: string; g: Poly }[];
};
/** What a case stores: a parcel code, or the ring of an area the customer drew. */
export type LandRef = { code: string } | { ring: Ring };
export type Land = Parcel & { drawn: boolean; /** Our layers cover most of it. Where they do not, nothing may be said about streams, lines or the plan. */ known: boolean; within: string[] };

export const landTitle = (l: Land) => (l.drawn ? "محدوده‌ی رسم‌شده" : `قطعه‌ی ${fa(l.code)}`);
export const fa = (v: string | number) => String(v).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[+d]);
export const en = (v: string) => v.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
export const num = (v: number, digits = 0) => v.toLocaleString("fa-IR", { maximumFractionDigits: digits });

export function resolveLand(v: Village, ref: LandRef): Land | null {
  if ("code" in ref) {
    const p = v.parcels.find((x) => x.code === ref.code);
    return p ? { ...p, drawn: false, known: true, within: [] } : null;
  }
  const [a, b, c, d] = bbox(ref.ring);
  const centre: [number, number] = [(a + c) / 2, (b + d) / 2];
  const hits = new Map<Parcel, number>();
  const near = v.parcels.filter((p) => { const q = bbox(p.g[0]); return q[0] < c && q[2] > a && q[1] < d && q[3] > b; });
  const points = gridPoints(ref.ring);
  for (const [x, y] of points) { const p = near.find((q) => inPoly(x, y, q.g)); if (p) hits.set(p, (hits.get(p) ?? 0) + 1); }
  const ranked = [...hits].sort((m, n) => n[1] - m[1]).map(([p]) => p);
  // Roads are no parcels, so a place inside the village limit counts as covered too.
  const covered = points.filter(([x, y]) => near.some((p) => inPoly(x, y, p.g)) || v.limit.some((g) => inPoly(x, y, g))).length;
  const known = covered > points.length / 2;
  const main = known ? ranked[0] : undefined;
  const blank = { ll: [0, 0] as [number, number], lu: "", pu: "", road: "", nb: "", val: "", pr: "", rw: 0, rc: "", rd: 0, fac: {} };
  return { ...(main ?? blank), code: "", g: [ref.ring], c: centre, area: ringArea(ref.ring), per: lineLength(ref.ring), drawn: true, known, within: ranked.map((p) => p.code) };
}

export type Check = { key: string; title: string; text: string; tone: "ok" | "look" | "stop" | "none" };
export type Analysis = { inside: boolean; plan: { u: string; share: number }[]; stream: number; power: number; checks: Check[] };

export function analyse(v: Village, l: Land): Analysis {
  if (!l.known) return { inside: false, plan: [], stream: Infinity, power: Infinity, checks: [{ key: "data", tone: "none", title: "از این زمین داده نداریم", text: `لایه‌های ما فقط ${v.name} را دارد. محدوده، کاربری، مسیل، خط برق و گذر این زمین بررسی نشده است.` }] };
  const ring = l.g[0];
  const points = gridPoints(ring);
  const [a, b, c, d] = bbox(ring);
  const inside = points.filter(([x, y]) => v.limit.some((p) => inPoly(x, y, p))).length > points.length / 2;
  const zones = v.plan.filter((p) => { const q = bbox(p.g[0]); return q[0] < c && q[2] > a && q[1] < d && q[3] > b; });
  const count = new Map<string, number>();
  for (const [x, y] of points) { const z = zones.find((p) => inPoly(x, y, p.g)); if (z) count.set(z.u, (count.get(z.u) ?? 0) + 1); }
  const plan = [...count].map(([u, n]) => ({ u, share: n / points.length })).filter((p) => p.share >= 0.02).sort((m, n) => n.share - m.share);
  const nearest = (lines: Ring[]) => lines.reduce((m, r) => Math.min(m, lineDistance(ring, r)), Infinity);
  const isStream = l.lu === "مسیل";
  const stream = isStream ? 0 : nearest(v.parcels.filter((p) => p.lu === "مسیل" && p.code !== l.code).map((p) => p.g[0]));
  const power = nearest(v.power.flat());
  const home = plan.filter((p) => p.u.includes("مسکونی")).reduce((s, p) => s + p.share, 0);
  const pct = `${num(home * 100)}٪`;

  const checks: Check[] = [
    inside
      ? { key: "limit", tone: "ok", title: "داخل محدوده‌ی روستا", text: "بیشتر این زمین داخل محدوده‌ی پیشنهادی طرح هادی است." }
      : { key: "limit", tone: "stop", title: "بیرون از محدوده‌ی روستا", text: "ساخت‌وساز بیرون از محدوده ضابطه‌ی جدا دارد و باید استعلام شود." },
    home >= 0.5
      ? { key: "plan", tone: "ok", title: `${pct} مسکونی در طرح هادی`, text: "بخش اصلی زمین در پهنه‌ی مسکونی طرح است." }
      : { key: "plan", tone: home > 0 ? "look" : "stop", title: home > 0 ? `فقط ${pct} مسکونی در طرح هادی` : "بدون پهنه‌ی مسکونی در طرح هادی", text: "پیش از خرید برای ساخت، کاربری را رسمی استعلام کنید." },
    isStream
      ? { key: "stream", tone: "stop", title: "خود زمین مسیل است", text: "این قطعه در نقشه‌ی وضع موجود به‌عنوان مسیل ثبت شده است." }
      : { key: "stream", tone: stream < 50 ? "look" : "ok", title: `${num(stream)} متر تا نزدیک‌ترین مسیل`, text: stream < 50 ? "نزدیک است؛ حریم را از آب منطقه‌ای استعلام کنید." : "در فاصله‌ی ۵۰ متری مسیلی در نقشه نیست." },
    { key: "power", tone: power < 20 ? "look" : "ok", title: `${num(power)} متر تا خط برق`, text: power < 20 ? "نزدیک است؛ حریم خط را از اداره‌ی برق استعلام کنید." : "در فاصله‌ی ۲۰ متری خط برقی در نقشه نیست." },
  ];
  if (l.rw) checks.push({ key: "road", tone: l.rw < 6 ? "look" : "ok", title: `گذر ${num(l.rw, 1)} متری، ${l.rc || "نوع نامشخص"}`, text: l.rw < 6 ? "گذر باریک است؛ احتمال عقب‌نشینی را بپرسید." : "پهنای گذر دسترسی در نقشه‌ی معابر." });
  return { inside, plan, stream, power, checks };
}

export type Hit = { kind: "parcel" | "place" | "point"; label: string; hint: string; x: number; y: number; code?: string; /** Found by Neshan, maybe outside the village. */ far?: boolean };

/** A place on Earth in the village's own metres. */
export const toLocal = (v: Village, lat: number, lng: number): [number, number] => { const [e, n] = toUtm(lat, lng, v.zone); return [e - v.x0, n - v.y0]; };

/** Search by parcel code, road, neighbourhood, coordinates (degrees or UTM) or a map link. */
export function search(v: Village, text: string): Hit[] {
  const q = en(text).replace(/ي/g, "ی").replace(/ك/g, "ک").trim();
  if (!q) return [];
  const read = readLandQuery(text);
  if (read.kind === "points") {
    // UTM from a deed without its zone: the map's own zone is the likely one.
    return read.points.filter((p) => read.points.length === 1 || p.zone === v.zone).map(({ lat, lng }) => {
      const [x, y] = toLocal(v, lat, lng);
      const p = v.parcels.find((r) => inPoly(x, y, r.g));
      return p ? { kind: "parcel", label: `قطعه‌ی ${fa(p.code)}`, hint: "زمین در این مختصات", x, y, code: p.code } : { kind: "point", label: "نقطه‌ی مختصات", hint: "در این نقطه قطعه‌ای ثبت نشده", x, y };
    });
  }
  if (/^\d+$/.test(q)) return v.parcels.filter((p) => p.code.includes(q)).slice(0, 7).map((p) => ({ kind: "parcel", label: `قطعه‌ی ${fa(p.code)}`, hint: `${num(p.area)} متر، ${p.lu}`, x: p.c[0], y: p.c[1], code: p.code }));
  const places = new Map<string, Hit>();
  for (const p of v.parcels) for (const [name, hint] of [[p.nb, "محله"], [p.road, "خیابان یا کوچه"]] as const)
    if (name.includes(q) && !places.has(name)) places.set(name, { kind: "place", label: name, hint, x: p.c[0], y: p.c[1] });
  if (v.name.includes(q)) places.set(v.name, { kind: "place", label: v.name, hint: "روستا", x: v.parcels[0].c[0], y: v.parcels[0].c[1] });
  return [...places.values()].slice(0, 7);
}
