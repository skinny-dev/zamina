import { z } from "zod";
import { db } from "@/db/client";
import { admin, ApiError, route } from "@/lib/api";
import { readPlan, removePlan } from "@/lib/plans";

type Context = { params: Promise<{ id: string }> };
const GONE = "این طرح پیدا نشد.";

/** The map is open to everyone, and so are its plans. */
export const GET = (request: Request, { params }: Context) =>
  route(request, async () => {
    const shapes = await readPlan(db(), z.uuid().parse((await params).id));
    if (!shapes) throw new ApiError(404, GONE);
    return shapes;
  });

export const DELETE = (request: Request, { params }: Context) =>
  route(request, async () => {
    await admin();
    if (!(await removePlan(db(), z.uuid().parse((await params).id)))) throw new ApiError(404, GONE);
  });
