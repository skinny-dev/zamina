import { z } from "zod";
import { db } from "@/db/client";
import { ApiError, body, route } from "@/lib/api";
import { signIn } from "@/lib/auth";
import { env } from "@/lib/env";
import { OTP, verifyCode } from "@/lib/otp";
import { latinDigits, normalizePhone } from "@/lib/phone";

export const POST = (request: Request) =>
  route(request, async () => {
    const input = await body(request, z.object({ phone: z.string().max(40), code: z.string().max(20) }));
    const phone = normalizePhone(input.phone);
    const code = latinDigits(input.code).trim();
    if (!phone || !new RegExp(`^\\d{${OTP.digits}}$`).test(code)) throw new ApiError(400, "کد را کامل بنویسید.");
    const result = await verifyCode({ db: db(), secret: env().AUTH_SECRET }, { phone, code });
    if (!result.ok) {
      if (result.reason === "wrong") throw new ApiError(400, `کد درست نیست. ${result.left.toLocaleString("fa-IR")} بار دیگر می‌توانید امتحان کنید.`);
      if (result.reason === "inactive") throw new ApiError(403, "این حساب غیرفعال است. با پشتیبانی زمینا تماس بگیرید.");
      throw new ApiError(410, "این کد دیگر کار نمی‌کند. کد تازه بگیرید.");
    }
    await signIn(result.user);
  });
