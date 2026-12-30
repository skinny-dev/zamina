import { z } from "zod";
import { db } from "@/db/client";
import { ApiError, route, signedIn } from "@/lib/api";
import { findFile } from "@/lib/cases";
import { env } from "@/lib/env";
import { readUpload, typeOf } from "@/lib/uploads";

export const GET = (request: Request, { params }: { params: Promise<{ id: string }> }) =>
  route(request, async () => {
    const file = await findFile(db(), await signedIn(), z.uuid().parse((await params).id));
    if (!file) throw new ApiError(404, "این فایل پیدا نشد.");
    // Always a download: a stranger's file never opens as a page of this site.
    return new Response(new Uint8Array(await readUpload(env().FILES_DIR, file.id)), {
      headers: { "Content-Type": typeOf(file.name), "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(file.name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`, "Cache-Control": "private, no-store" },
    });
  });
