import "server-only";
import { z } from "zod";
import type { User } from "../db/schema";
import { currentUser } from "./auth";
import { CaseError } from "./cases";

/** An answer for the person, in words they can act on. */
export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

const failed = (status: number, error: string) => Response.json({ error }, { status });

/** Runs a route: other sites may not call it, and every failure becomes a plain message. */
export async function route(request: Request, run: () => Promise<unknown>): Promise<Response> {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return failed(403, "این درخواست از سایت دیگری آمده است.");
  try {
    const result = await run();
    return result instanceof Response ? result : Response.json(result ?? { ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ApiError || error instanceof CaseError) return failed(error.status, error.message);
    if (error instanceof z.ZodError || error instanceof SyntaxError) return failed(400, "اطلاعات فرستاده‌شده کامل نیست.");
    console.error(error);
    return failed(500, "کاری در سرور درست انجام نشد. دوباره امتحان کنید.");
  }
}

export async function signedIn(): Promise<User> {
  const user = await currentUser();
  if (!user) throw new ApiError(401, "دوباره وارد شوید.");
  return user;
}

export async function admin(): Promise<User> {
  const user = await signedIn();
  if (user.role !== "ADMIN") throw new ApiError(403, "این کار فقط با مدیر است.");
  return user;
}

const BODY = 1_000_000;
export async function body<T>(request: Request, shape: z.ZodType<T>, most = BODY): Promise<T> {
  const text = await request.text();
  if (text.length > most) throw new ApiError(413, "حجم اطلاعات زیاد است.");
  return shape.parse(JSON.parse(text));
}
