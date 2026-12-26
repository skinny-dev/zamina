import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../db/connect";
import { plans, type User } from "../db/schema";
import type { PlanInfo, PlanShape } from "../studio/plan";

/** About ten times the village's own plan. */
export const PLAN_BYTES = 8_000_000;
const ring = z.array(z.number().min(-1e6).max(1e6)).min(4).max(40_000).refine((r) => r.length % 2 === 0);
export const planInput = z.object({
  name: z.string().trim().min(2).max(60),
  shapes: z.array(z.object({ u: z.string().max(80), g: z.array(ring).min(1).max(500), line: z.boolean().optional() })).min(1).max(20_000),
});

/** The plans the team added, for everyone who sees the map. */
export const listPlans = (db: Db): Promise<PlanInfo[]> => db.select({ id: plans.id, name: plans.name }).from(plans).orderBy(asc(plans.createdAt));

export async function readPlan(db: Db, id: string): Promise<PlanShape[] | null> {
  const [plan] = await db.select({ shapes: plans.shapes }).from(plans).where(eq(plans.id, id));
  return plan?.shapes ?? null;
}
export async function addPlan(db: Db, by: Pick<User, "id">, input: z.infer<typeof planInput>): Promise<PlanInfo> {
  const [plan] = await db.insert(plans).values({ ...input, createdBy: by.id }).returning({ id: plans.id, name: plans.name });
  return plan!;
}
export const removePlan = async (db: Db, id: string) => (await db.delete(plans).where(eq(plans.id, id)).returning({ id: plans.id })).length > 0;
