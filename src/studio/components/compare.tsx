import { MousePointerClick, X } from "lucide-react";
import { landTitle, num, type Analysis, type Land } from "@/studio/land";
import { toggleCompare } from "@/studio/store";
import { cn } from "@/studio/lib/utils";
import { TONE } from "@/studio/components/land";
import { Button } from "@/studio/components/ui/button";

/** How many lands fit side by side in the panel. */
export const MOST = 3;
type Row = { l: Land; a: Analysis };

const home = (a: Analysis) => a.plan.filter((p) => p.u.includes("مسکونی")).reduce((s, p) => s + p.share, 0);
/** Each line: its name, the value for one land, and the check whose tone marks it. */
const LINES: [name: string, value: (r: Row) => string, check?: string][] = [
  ["مساحت", ({ l }) => `${num(l.area)} متر`],
  ["وضع موجود", ({ l }) => l.lu || "نامشخص"],
  ["محدوده‌ی روستا", ({ a }) => (a.inside ? "داخل" : "بیرون"), "limit"],
  ["مسکونی در طرح هادی", ({ a }) => `${num(home(a) * 100)}٪`, "plan"],
  ["فاصله تا مسیل", ({ l, a }) => (l.lu === "مسیل" ? "خود مسیل" : `${num(a.stream)} متر`), "stream"],
  ["فاصله تا خط برق", ({ a }) => `${num(a.power)} متر`, "power"],
  ["پهنای گذر", ({ l }) => (l.rw ? `${num(l.rw, 1)} متر` : "ثبت نشده"), "road"],
  ["ارزش در طرح", ({ l }) => l.val || "ثبت نشده"],
];

/** The chosen lands side by side; every row holds the same fact for each of them. */
export function Compare({ rows, onOpen }: { rows: Row[]; onOpen: () => void }) {
  return (
    <div className="grid gap-4">
      {rows.length < MOST && (
        <p role="status" className={cn("flex items-center gap-2 rounded-md bg-muted p-3 text-sm", rows.length > 1 && "text-muted-foreground")}>
          <MousePointerClick className="size-4 shrink-0" />{rows.length < 2 ? "زمین دوم را روی نقشه بزنید تا کنار این یکی بیاید." : "برای زمین سوم، روی نقشه بزنید."}
        </p>
      )}
      <table data-compare className="w-full table-fixed text-sm">
        <thead><tr>{rows.map(({ l }) => (
          <th key={l.code} scope="col" className="pb-2 text-start align-top font-semibold">
            <span className="flex items-center justify-between gap-1">
              <a href={`#p-${l.code}`} onClick={onOpen} className="underline-offset-4 hover:underline">{landTitle(l)}</a>
              <Button size="icon-sm" variant="ghost" aria-label={`برداشتن ${landTitle(l)}`} onClick={() => toggleCompare(l.code)}><X /></Button>
            </span>
          </th>
        ))}</tr></thead>
        {LINES.map(([name, value, check]) => (
          <tbody key={name} className="border-t">
            <tr><th colSpan={rows.length} scope="rowgroup" className="pt-2.5 text-start text-xs font-normal text-muted-foreground">{name}</th></tr>
            <tr>{rows.map((r) => {
              const tone = r.a.checks.find((c) => c.key === check)?.tone;
              const [Icon, colour, label] = TONE[tone ?? "ok"];
              return <td key={r.l.code} className="pt-0.5 pb-2.5 align-top font-medium"><span className="flex items-start gap-1.5">{tone && <Icon className={cn("mt-0.5 size-4 shrink-0", colour)} aria-label={label} />}{value(r)}</span></td>;
            })}</tr>
          </tbody>
        ))}
      </table>
    </div>
  );
}
