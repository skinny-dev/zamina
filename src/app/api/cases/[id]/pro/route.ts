import { z } from "zod";
import { db } from "@/db/client";
import { body, route, signedIn } from "@/lib/api";
import { proPart, savePro } from "@/lib/cases";

export const PUT = (request: Request, { params }: { params: Promise<{ id: string }> }) =>
  route(request, async () => savePro(db(), await signedIn(), z.coerce.number().int().max(2 ** 31 - 1).parse((await params).id), await body(request, proPart)));
