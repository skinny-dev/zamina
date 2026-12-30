import { env, type Env } from "./env";

export type SendCode = (phone: string, code: string) => Promise<void>;

export class SmsError extends Error {}

async function post(url: string, init: RequestInit): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, method: "POST", signal: AbortSignal.timeout(10_000) });
  } catch {
    // The Kavenegar address holds the API key, so the original error is not passed on.
    throw new SmsError("SMS service did not answer");
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new SmsError(`SMS service answered ${response.status}`);
  return body;
}

export function createSender(config: Env): SendCode {
  switch (config.SMS_PROVIDER) {
    case "kavenegar":
      return async (phone, code) => {
        const body = (await post(`https://api.kavenegar.com/v1/${config.KAVENEGAR_API_KEY}/verify/lookup.json`, {
          body: new URLSearchParams({ receptor: phone, token: code, template: config.KAVENEGAR_TEMPLATE! }),
        })) as { return?: { status?: number } } | null;
        if (body?.return?.status !== 200) throw new SmsError(`Kavenegar status ${body?.return?.status}`);
      };
    case "smsir":
      return async (phone, code) => {
        const body = (await post("https://api.sms.ir/v1/send/verify", {
          headers: { "Content-Type": "application/json", Accept: "application/json", "X-API-KEY": config.SMSIR_API_KEY! },
          body: JSON.stringify({
            mobile: phone,
            templateId: Number(config.SMSIR_TEMPLATE_ID),
            parameters: [{ name: config.SMSIR_PARAMETER, value: code }],
          }),
        })) as { status?: number } | null;
        if (body?.status !== 1) throw new SmsError(`sms.ir status ${body?.status}`);
      };
    case "console":
      return async (phone, code) => {
        if (config.NODE_ENV === "production") throw new SmsError("SMS_PROVIDER=console does not send in production");
        console.info(`[sms] ${phone}: ${code}`);
      };
  }
}

export const sendCode: SendCode = (phone, code) => createSender(env())(phone, code);
