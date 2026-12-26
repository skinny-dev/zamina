import type { Poly } from "./geo";

/** One zone or line of an added plan, in the village's own metres. */
export type PlanShape = { u: string; g: Poly; line?: boolean };
export type PlanInfo = { id: string; name: string };

const COLOURS = 8;
/** The kinds in a plan, the commonest first, each with its colour variable. Kinds past the eighth share one. */
export function kindsOf(shapes: PlanShape[]): Map<string, string> {
  const count = new Map<string, number>();
  for (const s of shapes) count.set(s.u, (count.get(s.u) ?? 0) + 1);
  return new Map([...count].sort((a, b) => b[1] - a[1]).map(([u], i) => [u, i < COLOURS ? `p${i + 1}` : "p0"]));
}
/** What the colour key shows. */
export function legendOf(shapes: PlanShape[]): [colour: string, label: string][] {
  const kinds = [...kindsOf(shapes)];
  return [...kinds.slice(0, COLOURS).map(([u, c]): [string, string] => [c, u]), ...(kinds.length > COLOURS ? [["p0", "سایر"] as [string, string]] : [])];
}
