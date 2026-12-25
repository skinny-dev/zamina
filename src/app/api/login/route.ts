import { z } from "zod";
import { db } from "@/db/client";
import { ApiError, body, route } from "@/lib/api";
import { clientIp } from "@/lib/auth";
import { env, isLocal } from "@/lib/env";
import { purgeCodes, requestCode } from "@/lib/otp";
import { normalizePhone } from "@/lib/phone";
import { sendCode } from "@/lib/sms";

/** Sends a login code. On a developer's own machine the code comes back too, because no SMS is sent. */
export const POST = (request: Request) =>
  route(request, async () => {
    const phone = normalizePhone((await body(request, z.object({ phone: z.string().max(40) }))).phone);
    if (!phone) throw new ApiError(400, "شماره‌ی موبایل درست نیست. نمونه: ۰۹۱۲۱۲۳۴۵۶۷");
    const local = isLocal();
    let shown: string | undefined;
    await purgeCodes(db());
    const result = await requestCode(
      { db: db(), secret: env().AUTH_SECRET },
      { phone, ip: await clientIp(), unlimited: local, send: async (to, code) => { await sendCode(to, code); if (local) shown = code; } },
    );
    // During the wait the last code still works, so the person goes on to the code step.
    if (result.ok || result.reason === "cooldown") return { phone, wait: Math.max(0, Math.ceil((result.resendAt.getTime() - Date.now()) / 1000)), code: shown };
    throw result.reason === "sms" ? new ApiError(502, "پیامک فرستاده نشد. چند لحظه بعد دوباره امتحان کنید.") : new ApiError(429, "تعداد درخواست‌ها زیاد بود. یک ساعت دیگر امتحان کنید.");
  });
