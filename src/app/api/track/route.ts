import { z } from "zod";
import { db } from "@/db/client";
import { route } from "@/lib/api";
import { findReport } from "@/lib/cases";

export const GET = (request: Request) =>
  route(request, async () => ({ report: await findReport(db(), z.string().trim().min(3).max(60).parse(new URL(request.url).searchParams.get("code"))) }));
