import { z } from "zod";
import { db } from "@/db/client";
import { ApiError, body, route, signedIn } from "@/lib/api";
import { normalizePhone } from "@/lib/phone";
import { ROLES } from "@/lib/roles";
import { setActive, setStaff } from "@/lib/staff";

const SELF = "نقش و وضعیت خودتان را مدیر دیگری باید تغییر دهد.";

async function admin() {
  const user = await signedIn();
  if (user.role !== "ADMIN") throw new ApiError(403, "این کار فقط با مدیر است.");
  return user;
}

/** Adds a colleague or changes a role. */
export const POST = (request: Request) =>
  route(request, async () => {
    const actor = await admin();
    const input = await body(request, z.object({ phone: z.string().max(40), name: z.string().trim().min(2).max(80), role: z.enum(ROLES) }));
    const phone = normalizePhone(input.phone);
    if (!phone) throw new ApiError(400, "شماره‌ی موبایل درست نیست.");
    if ((await setStaff(db(), actor, { ...input, phone })) === "self") throw new ApiError(400, SELF);
  });

export const PATCH = (request: Request) =>
  route(request, async () => {
    const actor = await admin();
    const { id, active } = await body(request, z.object({ id: z.uuid(), active: z.boolean() }));
    if ((await setActive(db(), actor, id, active)) === "self") throw new ApiError(400, SELF);
  });
