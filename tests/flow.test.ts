import { expect, test } from "vitest";
import { search, type Village } from "../src/studio/land";
import { missing, openRows, samplePro, type Pro } from "../src/studio/pro";
import { INQUIRY, paidAt, reportOf, screened, SERVICES, step, type Action, type Case } from "../src/studio/flow";
import { crosses, gridPoints, lineDistance, ringArea, toLonLat, toUtm } from "../src/studio/geo";

const start = (service: string): Case => ({ id: "1", service, land: { code: "1" }, phone: "", docs: {}, note: "", status: screened(service, true), log: [] });
const run = (c: Case, ...a: Action[]) => a.reduce((x, y) => step(x, y, 0), c);
const toWork: Action[] = [{ type: "quote", price: 1 }, { type: "accept" }, { type: "pay", ok: true }, { type: "assign", expert: "ک" }, { type: "docsOk" }];

test("only pre-purchase starts with a free report", () => {
  expect(SERVICES.filter((s) => screened(s.id, true) === "free").map((s) => s.id)).toEqual(["buy"]);
  expect(screened("buy", false)).toBe("insufficient");
});
test("pre-purchase runs to delivery without offices", () => {
  const c = run(start("buy"), { type: "order" }, ...toWork, { type: "submit", opinion: "x" }, { type: "approve" });
  expect(c.status).toBe("report");
  expect(run(c, { type: "deliver", track: "T" })).toMatchObject({ status: "done", track: "T" });
});
test("services with offices pass through them", () => {
  expect(run(start("setback"), ...toWork, { type: "submit", opinion: "x" }, { type: "approve" }).status).toBe("offices");
});
test("side branches: failed payment, missing documents, return, cancel", () => {
  const quoted = run(start("use"), { type: "quote", price: 1 });
  expect(run(quoted, { type: "cancel" }).status).toBe("cancelled");
  expect(run(quoted, { type: "accept" }, { type: "pay", ok: false })).toMatchObject({ status: "pay", payFailed: true });
  const docs = run(quoted, { type: "accept" }, { type: "pay", ok: true }, { type: "assign", expert: "ک" }, { type: "askDocs", ask: "سند" });
  expect(docs.status).toBe("docs");
  expect(run(docs, { type: "sendDocs", file: "f" }).status).toBe("review");
  expect(run(start("use"), ...toWork, { type: "submit", opinion: "x" }, { type: "return", reason: "r" })).toMatchObject({ status: "work", returned: "r" });
});
test("an action outside its status changes nothing", () => {
  const c = start("buy");
  expect(step(c, { type: "pay", ok: true })).toBe(c);
});
test("geometry", () => {
  const sq = [0, 0, 10, 0, 10, 10, 0, 10, 0, 0];
  expect(ringArea(sq)).toBe(100);
  expect(lineDistance(sq, [15, 0, 15, 10])).toBe(5);
  expect(lineDistance(sq, [5, -5, 5, 20])).toBe(0);
  expect(gridPoints(sq).length).toBeGreaterThan(400);
  const [e, n] = toUtm(0, 51, 39);
  expect(e).toBeCloseTo(500000, 3);
  expect(n).toBeCloseTo(0, 3);
});

test("an invoice exists only after a successful payment", () => {
  const priced = run(start("setback"), { type: "quote", price: 1 }, { type: "accept" }, { type: "pay", ok: false });
  expect(paidAt(priced)).toBeUndefined();
  expect(paidAt(run(priced, { type: "pay", ok: true }))).toBe(0);
});
test("a report is free after screening and final after delivery", () => {
  expect(reportOf(start("buy"))).toBe("free");
  expect(reportOf(start("setback"))).toBeNull();
  expect(reportOf({ ...start("setback"), status: "done" })).toBe("final");
});

test("local metres land on the online map within a centimetre", () => {
  for (const [lat, lon] of [[37.316625, 49.979636], [35.7, 51.4], [27.2, 56.3]]) {
    const zone = Math.floor(lon / 6) + 31;
    const [x, y] = toLonLat(...toUtm(lat, lon, zone), zone);
    expect(Math.abs(x - lon)).toBeLessThan(1e-7);
    expect(Math.abs(y - lat)).toBeLessThan(1e-7);
  }
});

test("a drawn land whose sides cross is noticed", () => {
  expect(crosses([0, 0, 10, 0, 10, 10, 0, 10])).toBe(false);
  expect(crosses([0, 0, 10, 10, 10, 0, 0, 10])).toBe(true);
  expect(crosses([0, 0, 10, 0, 5, 10])).toBe(false);
  expect(crosses([0, 0, 10, 0, 10, 10, 5, 3, 0, 10])).toBe(false);
});
test("unanswered lines of the pro report are listed, and the needed ones block sending", () => {
  const p = { ...samplePro, rows: samplePro.rows } as Pro;
  expect(openRows(p).map(([id]) => id)).toContain("debt");
  expect(missing(p)).toEqual([]);
  expect(missing({ ...p, verdict: "", legal: " " })).toEqual(["نتیجه‌ی کلی", "کارشناس حقوقی"]);
});

test("every warning of the first check leads to a real service", () => {
  for (const id of Object.values(INQUIRY)) expect(SERVICES.some((s) => s.id === id)).toBe(true);
});
test("search reads UTM and map links as well as degrees", () => {
  const g = [[0, 0, 10, 0, 10, 10, 0, 10, 0, 0]];
  const v = { name: "", sample: true, x0: 600000, y0: 4040000, zone: 39, parcels: [{ code: "7", g }], limit: [], roads: [], power: [], plan: [] } as unknown as Village;
  const [lng, lat] = toLonLat(600005, 4040005, 39);
  for (const q of [`${lat.toFixed(7)}, ${lng.toFixed(7)}`, "600005 4040005", "39 600005 4040005", `https://maps.google.com/?q=${lat.toFixed(7)},${lng.toFixed(7)}`])
    expect(search(v, q), q).toMatchObject([{ kind: "parcel", code: "7" }]);
});
