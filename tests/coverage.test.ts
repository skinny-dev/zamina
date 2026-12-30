import { describe, expect, it } from "vitest";
import { analyse, resolveLand, type Parcel, type Village } from "@/studio/land";
import type { Ring } from "@/studio/geo";

const box = (x: number, y: number, w = 100, h = 100): Ring => [x, y, x + w, y, x + w, y + h, x, y + h, x, y];
const parcel = (code: string, g: Ring, lu: string): Parcel => ({ code, g: [g], c: [g[0]! + 50, g[1]! + 50], ll: [37, 50], area: 10000, per: 400, lu, pu: "", road: "", nb: "", val: "", pr: "", rw: 8, rc: "خاکی", rd: 0, fac: {} });
// Two parcels with a 20 m road between them, a stream beside, and a power line.
const village: Village = {
  name: "روستای آزمون", sample: true, x0: 0, y0: 0, zone: 39, limit: [[box(0, 0, 220, 100)]], roads: [], plan: [],
  parcels: [parcel("1", box(0, 0), "مسکونی"), parcel("2", box(120, 0), "مسیل")], power: [[[0, 150, 300, 150]]],
};
const drawn = (ring: Ring) => { const land = resolveLand(village, { ring })!; return { land, a: analyse(village, land) }; };

describe("land our layers do not cover", () => {
  it.each([["next door", box(400, 0)], ["far away", box(90_000, 90_000)], ["mostly outside, touching a parcel", box(-80, 0)]])("says so for a place %s", (_, ring) => {
    const { land, a } = drawn(ring);
    expect(land.known).toBe(false);
    expect(land.lu).toBe("");
    expect(a.checks.map((c) => [c.key, c.tone])).toEqual([["data", "none"]]);
    expect(a.checks[0]!.text).toContain("بررسی نشده");
    expect(a.checks[0]!.title).not.toMatch(/متر|مسیلی/);
  });
  it("still checks parcels, and drawings that lie mostly on our layers", () => {
    const own = resolveLand(village, { code: "1" })!;
    for (const a of [analyse(village, own), drawn(box(10, 10, 50, 50)).a, drawn(box(102, 10, 16, 60)).a]) {
      expect(a.checks.map((c) => c.key)).toEqual(expect.arrayContaining(["limit", "stream", "power"]));
      expect(Number.isFinite(a.stream)).toBe(true);
    }
  });
});
