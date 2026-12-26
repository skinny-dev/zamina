import type { Feature } from "geojson";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { connect } from "@/db/connect";
import { users } from "@/db/schema";
import { addPlan, listPlans, planInput, readPlan, removePlan } from "@/lib/plans";
import { toLonLat } from "@/studio/geo";
import { columnsOf, readPlanFile, toShapes } from "@/studio/import";
import type { Village } from "@/studio/land";
import { kindsOf, legendOf, type PlanShape } from "@/studio/plan";
import { TEST_URL } from "./setup-db";

const v = { name: "روستا", x0: 407_000, y0: 4_127_000, zone: 39, parcels: [{ c: [50, 50] }] } as unknown as Village;
const square = [[0, 0], [100, 0], [100, 100], [0, 100], [0, 0]];
const zone = (kind: string, ring: number[][]): Feature => ({ type: "Feature", properties: { id: ring[0]!.join(), کاربری: kind }, geometry: { type: "Polygon", coordinates: [ring] } });
const degrees = square.map(([x, y]) => toLonLat(v.x0 + x!, v.y0 + y!, v.zone));
const file = (name: string, data: unknown) => new File([typeof data === "string" ? data : JSON.stringify(data)], name);

describe("a plan file", () => {
  it("lands on the same metres from degrees and from UTM", () => {
    const utm = square.map(([x, y]) => [v.x0 + x!, v.y0 + y!]);
    for (const ring of [degrees, utm]) toShapes(v, [zone("مسکونی", ring)], "کاربری", "طرح")[0]!.g[0]!.forEach((n, i) => expect(n).toBeCloseTo(square.flat()[i]!, 0));
  });
  it("takes lines, leaves points out and refuses other places", async () => {
    const line: Feature = { type: "Feature", properties: null, geometry: { type: "LineString", coordinates: degrees.slice(0, 2) } };
    const point: Feature = { type: "Feature", properties: {}, geometry: { type: "Point", coordinates: degrees[0]! } };
    const read = await readPlanFile(file("a.geojson", { type: "FeatureCollection", features: [line, point] }));
    expect(toShapes(v, read, "", "معبر")).toMatchObject([{ u: "معبر", line: true }]);
    await expect(readPlanFile(file("a.json", { type: "FeatureCollection", features: [point] }))).rejects.toThrow("پیدا نشد");
    await expect(readPlanFile(file("a.json", "{"))).rejects.toThrow("باز نشد");
    await expect(readPlanFile(file("a.dwg", "x"))).rejects.toThrow("خوانده نمی‌شود");
    expect(() => toShapes(v, [zone("x", [[10, 10], [11, 10], [11, 11], [10, 10]])], "", "طرح")).toThrow("نمی‌افتد");
  });
  it("offers the column that tells kinds apart, not the one that names each shape", () => {
    const many = Array.from({ length: 60 }, (_, i) => zone(i % 2 ? "مسکونی" : "باغ", [[i, 0], [i + 1, 0], [i + 1, 1], [i, 0]]));
    expect(columnsOf(many)).toEqual(["کاربری"]);
  });
  it("colours the commonest eight kinds and joins the rest", () => {
    const shapes: PlanShape[] = Array.from({ length: 10 }, (_, i) => Array.from({ length: 10 - i }, () => ({ u: `k${i}`, g: [] }))).flat();
    expect(kindsOf(shapes).get("k0")).toBe("p1");
    expect(legendOf(shapes)).toHaveLength(9);
    expect(legendOf(shapes).at(-1)).toEqual(["p0", "سایر"]);
  });
});

describe("added plans", () => {
  const { db, close } = connect(TEST_URL, 1);
  const phone = "09120009901";
  let by: { id: string } | undefined;
  beforeAll(async () => { [by] = await db.insert(users).values({ phone, role: "ADMIN" }).returning(); });
  afterAll(async () => { await db.delete(users).where(eq(users.phone, phone)); await close(); });
  it("are kept, listed without their shapes and removed", async () => {
    const shapes = [{ u: "الف", g: [square.flat()] }];
    const plan = await addPlan(db, by!, planInput.parse({ name: " طرح تفصیلی ", shapes }));
    expect(await listPlans(db)).toEqual([{ id: plan.id, name: "طرح تفصیلی" }]);
    expect(await readPlan(db, plan.id)).toEqual(shapes);
    expect(await removePlan(db, plan.id)).toBe(true);
    expect(await removePlan(db, plan.id)).toBe(false);
  });
  it("refuse broken shapes", () => {
    for (const g of [[], [[1, 2, 3]], [[1, 2, 3, 4, 5]], [[1, 2, 3, 1e9]]]) expect(planInput.safeParse({ name: "طرح", shapes: [{ u: "", g }] }).success).toBe(false);
  });
});
