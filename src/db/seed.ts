import { eq } from "drizzle-orm";
import type { Db } from "./connect";
import { caseEvents, cases, users } from "./schema";
import { samples } from "../studio/samples";
import { TESTERS } from "../studio/testers";

/** Test accounts and sample cases for a developer's own machine. Does nothing the second time. */
export async function seedLocal(db: Db, now = Date.now()) {
  if (await db.$count(users, eq(users.phone, TESTERS[0].phone))) return;
  await db.transaction(async (tx) => {
    const made = await tx.insert(users).values(TESTERS).returning();
    const id = (role: string) => made.find((u) => u.role === role)!.id;
    for (const { log, expert, ...s } of samples(now)) {
      const [row] = await tx
        .insert(cases)
        .values({ ...s, customerId: id("CUSTOMER"), expertId: expert ? id("EXPERT") : null, service: "buy", clientRole: "خریدار", sample: true, createdAt: new Date(log[0].at) })
        .returning();
      await tx.insert(caseEvents).values(log.map((e) => ({ caseId: row.id, at: new Date(e.at), text: e.text, sms: e.sms })));
    }
  });
}
