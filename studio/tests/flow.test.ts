import { expect, test } from "vitest";
import { screened, SERVICES, step, type Action, type Case } from "../src/flow";
import { gridPoints, lineDistance, ringArea, toUtm } from "../src/geo";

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
