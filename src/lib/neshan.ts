import "server-only";
import { z } from "zod";
import { inIran, normalizeText, type Point } from "./geo";

/** Server-side calls to Neshan. The service key never reaches the browser. */
const API = "https://api.neshan.org";

export class NeshanError extends Error {
  constructor(readonly reason: "no-key" | "bad-key" | "limit" | "failed") {
    super(`neshan: ${reason}`);
  }
}

export type Place = Point & { title: string; detail: string; zoom: number };

const searchReply = z.object({
  items: z
    .array(
      z.object({
        title: z.string(),
        address: z.string().nullish(),
        region: z.string().nullish(),
        category: z.string().nullish(),
        location: z.object({ x: z.coerce.number(), y: z.coerce.number() }),
      }),
    )
    .default([]),
});
const addressReply = z.object({ status: z.string(), formatted_address: z.string().nullish() });

async function call(path: string, params: Record<string, string>, maxAge: number): Promise<unknown> {
  // Read apart from env(): the map must work without the database settings.
  const key = process.env.NESHAN_API_KEY?.trim();
  if (!key) throw new NeshanError("no-key");
  let reply: Response;
  try {
    reply = await fetch(`${API}${path}?${new URLSearchParams(params)}`, {
      headers: { "Api-Key": key },
      signal: AbortSignal.timeout(8000),
      next: { revalidate: maxAge },
    });
  } catch {
    throw new NeshanError("failed");
  }
  if (reply.ok) return reply.json().catch(() => Promise.reject(new NeshanError("failed")));
  // Neshan's own codes: 480, 483, 484, 485 are about the key; 481 and 482 about the quota.
  if ([401, 403, 480, 483, 484, 485].includes(reply.status)) throw new NeshanError("bad-key");
  if ([429, 481, 482].includes(reply.status)) throw new NeshanError("limit");
  throw new NeshanError("failed");
}

const ZOOM: Record<string, number> = { region: 13, municipal: 15 };

export async function searchPlaces(text: string, near: Point): Promise<Place[]> {
  const term = normalizeText(text);
  // Rounded so that small moves of the map reuse the cached answer.
  const params = { term, lat: near.lat.toFixed(1), lng: near.lng.toFixed(1) };
  const parsed = searchReply.safeParse(await call("/v1/search", params, 86400));
  if (!parsed.success) throw new NeshanError("failed");
  // Neshan sorts by distance only. A town with the typed name should come before a shop next door.
  const rank = (item: (typeof parsed.data.items)[number]) =>
    (normalizeText(item.title) === term ? 0 : 2) + (item.category === "region" ? 0 : 1);
  return parsed.data.items
    .toSorted((a, b) => rank(a) - rank(b))
    .map((item) => ({
      title: item.title,
      detail: [item.region, item.address].filter(Boolean).join("، "),
      lat: item.location.y,
      lng: item.location.x,
      zoom: ZOOM[item.category ?? ""] ?? 17,
    }))
    .filter(inIran)
    .slice(0, 7);
}

export async function addressOf({ lat, lng }: Point): Promise<string | null> {
  const parsed = addressReply.safeParse(await call("/v5/reverse", { lat: lat.toFixed(5), lng: lng.toFixed(5) }, 86400));
  if (!parsed.success) throw new NeshanError("failed");
  return parsed.data.status === "OK" ? parsed.data.formatted_address || null : null;
}

const STATUS = { "no-key": 503, "bad-key": 502, limit: 429, failed: 502 } as const;

/** These routes spend our quota, so other sites may not call them from a visitor's browser. */
export async function neshanRoute(request: Request, run: (params: URLSearchParams) => Promise<unknown>): Promise<Response> {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return Response.json({ error: "forbidden" }, { status: 403 });
  try {
    return Response.json(await run(new URL(request.url).searchParams));
  } catch (error) {
    if (error instanceof z.ZodError) return Response.json({ error: "bad-request" }, { status: 400 });
    if (!(error instanceof NeshanError)) throw error;
    if (error.reason !== "limit") console.error(error.message);
    return Response.json({ error: error.reason }, { status: STATUS[error.reason] });
  }
}

export const pointParams = z
  .object({ lat: z.coerce.number(), lng: z.coerce.number() })
  .refine(inIran, "outside Iran");
