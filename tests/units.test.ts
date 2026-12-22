import { afterEach, describe, expect, it, vi } from "vitest";
import { parseEnv } from "@/lib/env";
import { normalizePhone } from "@/lib/phone";
import { isNewer } from "@/lib/releases";
import { canOpen, homeOf, ROLES } from "@/lib/roles";
import { createSender } from "@/lib/sms";

const base = { DATABASE_URL: "postgres://x", AUTH_SECRET: "x".repeat(32) };
afterEach(() => vi.unstubAllGlobals());

describe("phone", () => {
  it.each(["09121234567", "۰۹۱۲۱۲۳۴۵۶۷", "٠٩١٢١٢٣٤٥٦٧", "+98 912 123 4567", "00989121234567", "9121234567", "0912-123-4567"])("reads %s", (input) =>
    expect(normalizePhone(input)).toBe("09121234567"),
  );
  it.each(["", "0912123456", "091212345678", "02112345678", "0912123456a"])("refuses %s", (input) => expect(normalizePhone(input)).toBeNull());
});

describe("roles", () => {
  it("gives every role a home that it can open", () => {
    for (const role of ROLES) expect(canOpen(role, homeOf(role))).toBe(true);
  });
  it("keeps panels closed to others", () => {
    expect(canOpen("CUSTOMER", "/expert")).toBe(false);
    expect(canOpen("EXPERT", "/admin")).toBe(false);
    expect(canOpen("SUPPORT", "/admin/users")).toBe(false);
  });
});

describe("new marks", () => {
  it("marks only what is newer than the latest release", () => {
    expect(isNewer("0.2.0", "0.1.0")).toBe(true);
    expect(isNewer("0.10.0", "0.9.0")).toBe(true);
    expect(isNewer("0.1.0", "0.1.0")).toBe(false);
    expect(isNewer("0.1.9", "0.2.0")).toBe(false);
    expect(isNewer("0.1.0", null)).toBe(false);
  });
});

describe("sms", () => {
  const reply = (body: unknown, status = 200) => {
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => Response.json(body, { status }));
    vi.stubGlobal("fetch", fetch);
    return fetch;
  };
  const kavenegar = parseEnv({ ...base, SMS_PROVIDER: "kavenegar", KAVENEGAR_API_KEY: "key", KAVENEGAR_TEMPLATE: "login" });
  const smsir = parseEnv({ ...base, SMS_PROVIDER: "smsir", SMSIR_API_KEY: "key", SMSIR_TEMPLATE_ID: "100" });

  it("sends through Kavenegar", async () => {
    const fetch = reply({ return: { status: 200 } });
    await createSender(kavenegar)("09121234567", "12345");
    expect(fetch.mock.calls[0]![0]).toBe("https://api.kavenegar.com/v1/key/verify/lookup.json");
    expect(String(fetch.mock.calls[0]![1].body)).toBe("receptor=09121234567&token=12345&template=login");
  });
  it("sends through sms.ir", async () => {
    const fetch = reply({ status: 1 });
    await createSender(smsir)("09121234567", "12345");
    expect(JSON.parse(String(fetch.mock.calls[0]![1].body))).toEqual({
      mobile: "09121234567",
      templateId: 100,
      parameters: [{ name: "CODE", value: "12345" }],
    });
  });
  it("reports a refusal, also one inside a 200 answer", async () => {
    reply({ return: { status: 418 } });
    await expect(createSender(kavenegar)("09121234567", "12345")).rejects.toThrow("418");
    reply({}, 500);
    await expect(createSender(smsir)("09121234567", "12345")).rejects.toThrow("500");
  });
  it("does not leak the API key when the network fails", async () => {
    vi.stubGlobal("fetch", async (url: string) => Promise.reject(new Error(url)));
    await expect(createSender(kavenegar)("09121234567", "12345")).rejects.not.toThrow("/key/");
  });
  it("needs its settings, and never prints codes in production", async () => {
    expect(() => parseEnv({ ...base, SMS_PROVIDER: "kavenegar" })).toThrow("KAVENEGAR_API_KEY");
    await expect(createSender(parseEnv({ ...base, NODE_ENV: "production" }))("09121234567", "12345")).rejects.toThrow();
  });
});
