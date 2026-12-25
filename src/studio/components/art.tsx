import { useMemo } from "react";
import { bbox, type Poly, type Ring } from "@/studio/geo";
import type { Land, Village } from "@/studio/land";
import { family, path } from "@/studio/components/land";

const R = 78; // half of the drawn square, in metres
const GAP = 92; // height between two layers
const ISO = "matrix(.866 .5 -.866 .5 0 0)";
const iso = (x: number, y: number) => [0.866 * (x - y), 0.5 * (x + y)] as const;
const LAYERS = ["وضع موجود", "طرح هادی", "مسیل و خط برق"];

/** The three map layers of one real land, stacked, with the land rising through them. */
export function LayerStack({ v, land }: { v: Village; land: Land }) {
  const art = useMemo(() => {
    const [cx, cy] = land.c;
    const move = (r: Ring) => r.map((n, i) => +(n - (i % 2 ? cy : cx)).toFixed(1));
    const near = (g: Poly) => { const q = bbox(g[0]); return q[0] < cx + R && q[2] > cx - R && q[1] < cy + R && q[3] > cy - R; };
    const shape = (g: Poly, u: string) => ({ d: path(g.map(move)), u: `u-${family(u)}` });
    const parcels = v.parcels.filter((p) => near(p.g));
    const mine = move(land.g[0]);
    const pts: (readonly [number, number])[] = [];
    for (let i = 0; i < mine.length; i += 2) pts.push(iso(mine[i], -mine[i + 1]));
    return {
      now: parcels.map((p) => shape(p.g, p.lu)), plan: v.plan.filter((p) => near(p.g)).map((p) => shape(p.g, p.u)),
      water: parcels.filter((p) => p.lu === "مسیل").map((p) => shape(p.g, p.lu)), edges: parcels.map((p) => path([move(p.g[0])])),
      power: v.power.flat().filter((r) => near([r])).map((r) => path([move(r)]).slice(0, -1)), mine: path([mine]), pts,
    };
  }, [v, land]);
  const wall = (y: number) => art.pts.slice(1).map((b, i) => { const a = art.pts[i]; return <path key={i} className="wall" d={`M${a[0]} ${a[1] + y}L${b[0]} ${b[1] + y}V${b[1] + y - GAP}L${a[0]} ${a[1] + y - GAP}Z`} />; });
  const e = R * 1.732, h = R;
  return (
    <svg className="stack mx-auto block w-full max-w-xl" viewBox={`-150 ${-h - 2 * GAP - 14} 300 ${2 * h + 2 * GAP + 36}`} role="img" aria-label="سه لایه‌ی نقشه‌ی یک زمین واقعی: وضع موجود، طرح هادی، مسیل و خط برق">
      <defs><clipPath id="tile"><rect x={-R} y={-R} width={2 * R} height={2 * R} rx="5" /></clipPath></defs>
      <ellipse cx="0" cy={h * 0.35 + 8} rx={e * 0.95} ry={h * 0.8} className="shade" />
      {LAYERS.map((name, i) => {
        const y = -i * GAP;
        return (
          <g key={name} className="rise" style={{ animationDelay: `${i * 140}ms` }}>
            <path className="side" d={`M${-e} ${y}L0 ${h + y}L${e} ${y}v6L0 ${h + y + 6}L${-e} ${y + 6}Z`} />
            <g transform={`translate(0 ${y}) ${ISO}`}>
              <g clipPath="url(#tile)">
                <rect x={-R} y={-R} width={2 * R} height={2 * R} className={i === 2 ? "glass" : "ground"} />
                {(i === 0 ? art.now : i === 1 ? art.plan : art.water).map((s, k) => <path key={k} d={s.d} className={s.u} />)}
                {i < 2 && art.edges.map((d, k) => <path key={k} d={d} className="line" />)}
                {i === 2 && art.power.map((d, k) => <path key={k} d={d} className="wire" />)}
              </g>
              <path d={art.mine} className="mine" />
            </g>
            {i < 2 && wall(y)}
            <g transform={`translate(${e * 0.62} ${y + h * 0.62})`}>
              <rect x="-34" y="-9" width="68" height="18" rx="9" className="tag" />
              <text y="3.2" fontSize="8.5">{name}</text>
            </g>
          </g>
        );
      })}
    </svg>
  );
}

/** The village's own parcel lines, used as a quiet background. */
export function Fabric({ v, className }: { v: Village; className?: string }) {
  const d = useMemo(() => v.parcels.map((p) => path([p.g[0]])).join(""), [v]);
  const [x, y] = v.parcels[Math.floor(v.parcels.length / 2)].c;
  return <svg aria-hidden className={className} viewBox={`${x - 450} ${-y - 150} 900 300`} preserveAspectRatio="xMidYMid slice"><path d={d} fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke" /></svg>;
}

const paper = <><rect x="34" y="12" width="52" height="66" rx="5" className="a-card" /><path d="M44 26h22M44 36h32M44 46h32" className="a-line" /></>;
/** One small drawing for each step of the order. */
export const STEP_ART = [
  <><path d="M14 58 46 40l22 13-32 18Z" className="a-green" /><path d="m46 40 24-13 26 15-28 11Z" className="a-sand" /><path d="m68 53 28-11 10 7-34 20-13-7Z" className="a-water" /><path d="M58 50c-9-12-14-18-14-25a14 14 0 0 1 28 0c0 7-5 13-14 25Z" className="a-brand" /><circle cx="58" cy="25" r="5" className="a-hole" /></>,
  <><path d="M16 60 60 36l44 24-44 24Z" className="a-water" /><path d="M16 46 60 22l44 24-44 24Z" className="a-green" /><path d="M16 32 60 8l44 24-44 24Z" className="a-sand" /><path d="m48 32 9 7 17-15" className="a-check" /></>,
  <><rect x="46" y="8" width="52" height="66" rx="5" className="a-back" />{paper}<circle cx="38" cy="68" r="13" className="a-navy" /><path d="M38 62v12M32 68h12" className="a-white" /></>,
  <><rect x="18" y="22" width="84" height="50" rx="7" className="a-navy" /><path d="M18 36h84" className="a-strip" /><rect x="28" y="52" width="26" height="9" rx="2" className="a-sand" /><circle cx="94" cy="66" r="13" className="a-brand" /><path d="m88 66 4.5 4.5 8-8" className="a-white" /></>,
  <>{paper}<path d="M44 56h16" className="a-line" /><path d="m70 66-6 18 12-5 12 5-6-18Z" className="a-navy" /><circle cx="76" cy="60" r="14" className="a-brand" /><path d="m70 60 4.5 4.5 8-8" className="a-white" /></>,
].map((art, i) => <svg key={i} viewBox="0 0 120 90" aria-hidden className="art h-24 w-32">{art}</svg>);
