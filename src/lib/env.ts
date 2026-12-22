import { z } from "zod";

const optional = z.string().trim().transform((v) => v || undefined).optional();

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DATABASE_URL: z.string().min(1),
    SITE_URL: z.url().default("http://localhost:3000"),
    AUTH_SECRET: z.string().min(32, "AUTH_SECRET must be at least 32 characters"),
    SMS_PROVIDER: z.enum(["console", "kavenegar", "smsir"]).default("console"),
    KAVENEGAR_API_KEY: optional,
    KAVENEGAR_TEMPLATE: optional,
    SMSIR_API_KEY: optional,
    SMSIR_TEMPLATE_ID: optional,
    SMSIR_PARAMETER: z.string().default("CODE"),
    TRUST_PROXY: z.string().default("0").transform((v) => v === "1"),
  })
  .superRefine((env, ctx) => {
    const need = (key: keyof typeof env) => {
      if (!env[key]) ctx.addIssue({ code: "custom", path: [key], message: `${key} is required for ${env.SMS_PROVIDER}` });
    };
    if (env.SMS_PROVIDER === "kavenegar") {
      need("KAVENEGAR_API_KEY");
      need("KAVENEGAR_TEMPLATE");
    }
    if (env.SMS_PROVIDER === "smsir") {
      need("SMSIR_API_KEY");
      need("SMSIR_TEMPLATE_ID");
    }
  });

export type Env = z.output<typeof schema>;

export const parseEnv = (source: Record<string, string | undefined>): Env => schema.parse(source);

let cached: Env | undefined;
/** Read on first use, not at import, so that `next build` needs no secrets. */
export const env = (): Env => (cached ??= parseEnv(process.env));
