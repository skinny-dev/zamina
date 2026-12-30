import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { body, route, signedIn } from "@/lib/api";

const profile = z
  .object({
    name: z.string().trim().max(80),
    email: z.union([z.literal(""), z.email().max(200)]),
    city: z.string().trim().max(80),
    sms: z.boolean(),
    saved: z.array(z.union([z.strictObject({ code: z.string().max(40) }), z.strictObject({ ring: z.array(z.number()).max(800) })])).max(200),
    seen: z.number().int().positive(),
  })
  .partial();

export const PATCH = (request: Request) =>
  route(request, async () => {
    const user = await signedIn();
    const { saved, seen, ...rest } = await body(request, profile);
    const change = { ...rest, ...(saved && { savedLands: saved }), ...(seen && { seenAt: new Date(Math.min(seen, Date.now())) }) };
    if (Object.keys(change).length) await db().update(users).set(change).where(eq(users.id, user.id));
  });
