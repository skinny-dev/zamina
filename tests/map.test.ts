import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as places } from "@/app/api/places/route";
import { GET as address } from "@/app/api/address/route";
import { utmToPoint } from "@/lib/geo";
import { readLandQuery } from "@/lib/land-query";
import { findProvinces, PROVINCES } from "@/lib/provinces";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const point = (input: string) => {
  const read = readLandQuery(input);
  if (read.kind !== "points" || read.points.length !== 1) throw new Error(`${input}: ${JSON.stringify(read)}`);
  return read.points[0]!;
};

describe("land query", () => {
  it.each([
    "37.3, 49.97",
    "49.97 37.3",
    "۳۷٫۳، ۴۹٫۹۷",
    "37.3N 49.97E",
    "عرض: 37.3 طول: 49.97",
    `37°18'00"N 49°58'12"E`,
    "https://www.google.com/maps/@37.3,49.97,15z",
    "https://www.google.com/maps/place/x/@35.1,51.1,15z/data=!3m1!4b1!4m5!3d37.3!4d49.97",
    "https://maps.google.com/?q=37.3%2C49.97",
  ])("reads %s", (input) => {
    expect(point(input).lat).toBeCloseTo(37.3, 5);
    expect(point(input).lng).toBeCloseTo(49.97, 5);
  });
  it("reads UTM from a deed, and offers every zone when none is given", () => {
    // Reference values from PROJ (EPSG:32639 and 32641).
    const tehran = utmToPoint(39, 535379.51, 3949895.09);
    expect(tehran.lat).toBeCloseTo(35.6923338, 6);
    expect(tehran.lng).toBeCloseTo(51.3910348, 6);
    const farWest = utmToPoint(41, 212345, 2912345);
    expect(farWest.lat).toBeCloseTo(26.3020862, 6);
    expect(farWest.lng).toBeCloseTo(60.119015, 6);
    expect(point("39 535379 3949895").zone).toBe(39);
    expect(point("زون ۳۹ X=535379.51 Y=3949895.09").zone).toBe(39);
    const open = readLandQuery("535379 3949895");
    expect(open.kind === "points" && open.points.map((p) => p.zone)).toEqual([38, 39, 40, 41]);
  });
  it.each([
    ["", "empty"],
    ["48.85, 2.35", "outside"],
    ["https://maps.app.goo.gl/abc", "short-link"],
    ["پلاک ثبتی ۱۲/۳۴۵", "record"],
    ["۱۲/۳۴۵", "record"],
    ["4351234567", "record"],
    ["رشت، خیابان امام پلاک ۱۲", "text"],
    ["میدان ۷ تیر", "text"],
  ])("reads %s as %s", (input, kind) => expect(readLandQuery(input).kind).toBe(kind));
});

describe("provinces", () => {
  it("has all 31, and finds them by any word or spelling", () => {
    expect(new Set(PROVINCES.map((p) => p.name)).size).toBe(31);
    expect(findProvinces("استان گیلان").map((p) => p.name)).toEqual(["گیلان"]);
    expect(findProvinces("كردستان").map((p) => p.name)).toEqual(["کردستان"]);
    expect(findProvinces("رضوی").map((p) => p.name)).toEqual(["خراسان رضوی"]);
    expect(findProvinces("رشت")).toEqual([]);
  });
});

describe("neshan routes", () => {
  const ask = (path: string, headers = {}) => new Request(`http://localhost${path}`, { headers });
  const near = "lat=35.7&lng=51.4";

  it("puts the town before nearby shops, and keeps the key on the server", async () => {
    vi.stubEnv("NESHAN_API_KEY", "secret");
    const item = (title: string, category: string, x: number, y: number) => ({ title, category, region: "ایران", location: { x, y, z: "NaN" } });
    const fetch = vi.fn(async (_url: string, _init: RequestInit) =>
      Response.json({ count: 2, items: [item("فرش رشت", "place", 51.4, 35.7), item("رشت", "region", 49.58, 37.28)] }),
    );
    vi.stubGlobal("fetch", fetch);
    const reply = await places(ask(`/api/places?term=${encodeURIComponent("رشت")}&${near}`));
    const text = await reply.text();
    expect(JSON.parse(text).places.map((p: { title: string }) => p.title)).toEqual(["رشت", "فرش رشت"]);
    expect(text).not.toContain("secret");
    expect(new Headers(fetch.mock.calls[0]![1].headers).get("Api-Key")).toBe("secret");
  });
  it("says why it cannot answer", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("NESHAN_API_KEY", "");
    expect((await places(ask(`/api/places?term=abc&${near}`))).status).toBe(503);
    vi.stubEnv("NESHAN_API_KEY", "secret");
    // Response refuses no status up to 599, so Neshan's own codes can be used as they are.
    for (const [status, error] of [[480, "bad-key"], [482, "limit"], [500, "failed"]] as const) {
      vi.stubGlobal("fetch", async () => new Response("{}", { status }));
      expect(await (await places(ask(`/api/places?term=abc&${near}`))).json()).toEqual({ error });
    }
  });
  it("refuses other sites and bad input", async () => {
    expect((await places(ask(`/api/places?term=abc&${near}`, { "sec-fetch-site": "cross-site" }))).status).toBe(403);
    expect((await places(ask(`/api/places?term=a&${near}`))).status).toBe(400);
    expect((await address(ask("/api/address?lat=1&lng=2"))).status).toBe(400);
  });
});
