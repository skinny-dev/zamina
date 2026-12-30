import { db } from "@/db/client";
import { admin, body, route } from "@/lib/api";
import { addPlan, PLAN_BYTES, planInput } from "@/lib/plans";

/** Adds a plan to the map's layers. */
export const POST = (request: Request) =>
  route(request, async () => {
    const actor = await admin();
    return addPlan(db(), actor, await body(request, planInput, PLAN_BYTES));
  });
