"use server";

import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { clientIp, signIn } from "@/lib/auth";
import { env } from "@/lib/env";
import { OTP, purgeCodes, requestCode, verifyCode } from "@/lib/otp";
import { latinDigits, normalizePhone } from "@/lib/phone";
import { homeOf } from "@/lib/roles";
import { sendCode } from "@/lib/sms";

export type LoginState = { step: "phone" | "code"; phone: string; error?: string; waitSeconds?: number };

const fa = (n: number) => n.toLocaleString("fa-IR");
const secondsTo = (date: Date) => Math.max(0, Math.ceil((date.getTime() - Date.now()) / 1000));

async function askCode(input: string): Promise<LoginState> {
  const phone = normalizePhone(input);
  if (!phone) return { step: "phone", phone: input.slice(0, 30), error: "شماره‌ی موبایل درست نیست. نمونه: ۰۹۱۲۱۲۳۴۵۶۷" };
  await purgeCodes(db());
  const result = await requestCode({ db: db(), secret: env().AUTH_SECRET }, { phone, ip: await clientIp(), send: sendCode });
  // During the wait the last code still works, so the person goes on to the code step.
  if (result.ok || result.reason === "cooldown") return { step: "code", phone, waitSeconds: secondsTo(result.resendAt) };
  return {
    step: "phone",
    phone,
    error: result.reason === "sms" ? "پیامک فرستاده نشد. چند لحظه بعد دوباره امتحان کنید." : "تعداد درخواست‌ها زیاد بود. یک ساعت دیگر امتحان کنید.",
  };
}

export async function loginAction(previous: LoginState, form: FormData): Promise<LoginState> {
  const text = (name: string) => String(form.get(name) ?? "");
  const phone = text("phone");
  switch (text("intent")) {
    case "change":
      return { step: "phone", phone: phone.slice(0, 30) };
    case "verify":
      break;
    default:
      return askCode(phone);
  }

  const normalized = normalizePhone(phone);
  if (!normalized) return { step: "phone", phone: "", error: "شماره‌ی موبایل را دوباره بنویسید." };
  const code = latinDigits(text("code")).replace(/\s/g, "");
  const stay = { step: "code", phone: normalized, waitSeconds: 0 } as const;
  if (!new RegExp(`^\\d{${OTP.digits}}$`).test(code)) return { ...stay, error: `کد ${fa(OTP.digits)} رقم است.` };

  const result = await verifyCode({ db: db(), secret: env().AUTH_SECRET }, { phone: normalized, code });
  if (!result.ok) {
    if (result.reason === "wrong") return { ...stay, error: `کد درست نیست. ${fa(result.left)} بار دیگر می‌توانید امتحان کنید.` };
    if (result.reason === "inactive") return { step: "phone", phone: normalized, error: "این حساب غیرفعال است. با پشتیبانی زمینا تماس بگیرید." };
    return { ...stay, error: "این کد دیگر کار نمی‌کند. کد تازه بگیرید." };
  }
  await signIn(result.user);
  redirect(homeOf(result.user.role));
}
