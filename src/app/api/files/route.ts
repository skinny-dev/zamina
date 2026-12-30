import { db } from "@/db/client";
import { ApiError, route, signedIn } from "@/lib/api";
import { env } from "@/lib/env";
import { saveUpload, UPLOAD } from "@/lib/uploads";

const REFUSED = {
  type: "این نوع فایل پذیرفته نمی‌شود. PDF، عکس، DWG، DXF، KML، ZIP یا Word بفرستید.",
  size: "فایل باید کمتر از ۲۰ مگابایت باشد و خالی نباشد.",
  many: "فایل‌های فرستاده‌نشده زیاد شده است. اول درخواست قبلی را ثبت کنید.",
};

export const POST = (request: Request) =>
  route(request, async () => {
    const user = await signedIn();
    // Refused by its declared size first, so that a huge body is not read into memory.
    if (Number(request.headers.get("content-length") ?? Infinity) > UPLOAD.bytes + 100_000) throw new ApiError(413, REFUSED.size);
    const file = (await request.formData()).get("file");
    if (!(file instanceof File)) throw new ApiError(400, "فایلی نرسید.");
    const saved = await saveUpload(db(), env().FILES_DIR, user, file);
    if (!saved.ok) throw new ApiError(400, REFUSED[saved.reason]);
    return { id: saved.id, name: saved.name };
  });
