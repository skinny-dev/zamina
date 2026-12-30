import { z } from "zod";
import { db } from "@/db/client";
import { body, route, signedIn } from "@/lib/api";
import { actOnCase, caseAction } from "@/lib/cases";
import { isLocal } from "@/lib/env";
import { village } from "@/lib/village";

export const POST = (request: Request, { params }: { params: Promise<{ id: string }> }) =>
  route(request, async () =>
    actOnCase(db(), village(), await signedIn(), z.coerce.number().int().max(2 ** 31 - 1).parse((await params).id), await body(request, caseAction), { demoPay: isLocal() }),
  );
