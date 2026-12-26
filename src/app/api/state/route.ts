import { db } from "@/db/client";
import { route } from "@/lib/api";
import { currentUser } from "@/lib/auth";
import { listCases } from "@/lib/cases";
import { isLocal } from "@/lib/env";
import { listPlans } from "@/lib/plans";
import { listStaff } from "@/lib/staff";
import type { Me, Session } from "@/studio/store";

/** All the page needs to know about the signed-in person. */
export const GET = (request: Request) =>
  route(request, async (): Promise<Session> => {
    const user = await currentUser();
    const local = isLocal();
    const plans = await listPlans(db());
    if (!user) return { me: null, cases: [], staff: [], plans, local };
    const me: Me = {
      id: user.id, phone: user.phone, role: user.role, name: user.name ?? "", email: user.email ?? "", city: user.city ?? "",
      sms: user.sms, saved: user.savedLands, seen: user.seenAt?.getTime() ?? 0,
    };
    const staff = user.role === "ADMIN" ? (await listStaff(db())).map(({ id, name, phone, role, active }) => ({ id, name: name ?? "", phone, role, active })) : [];
    return { me, cases: await listCases(db(), user), staff, plans, local };
  });
