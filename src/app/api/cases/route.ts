import { db } from "@/db/client";
import { body, route, signedIn } from "@/lib/api";
import { createCase, newCase } from "@/lib/cases";
import { village } from "@/lib/village";

export const POST = (request: Request) => route(request, async () => createCase(db(), village(), await signedIn(), await body(request, newCase)));
