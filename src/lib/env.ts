import { z } from "zod";

const optional = z.string().trim().transform((v) => v || undefined).optional();

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    /** postgres://… on a server. Anything else is a folder, and the built-in database keeps its files there. */
    DATABASE_URL: z.string().trim().default("").transform((v) => v || ".data/db"),
    /** Uploaded documents. Never inside public/. */
    FILES_DIR: z.string().trim().default("").transform((v) => v || ".data/files"),
    SITE_URL: z.url().default("http://localhost:4310"),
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
    if (env.NODE_ENV === "production" && !isPostgres(env.DATABASE_URL))
      ctx.addIssue({ code: "custom", path: ["DATABASE_URL"], message: "a server needs a postgres:// address" });
  });

export type Env = z.output<typeof schema>;

export const isPostgres = (url: string) => /^postgres(ql)?:\/\//.test(url);
export const parseEnv = (source: Record<string, string | undefined>): Env => schema.parse(source);

let cached: Env | undefined;
/** Read on first use, not at import, so that `next build` needs no secrets. */
export const env = (): Env => (cached ??= parseEnv(process.env));

/**
 * True only on a developer's own machine: the login code is shown on the page and payment is a demo.
 * It needs both, so neither a server nor a real SMS account can switch it on by accident.
 */
export const isLocal = () => env().NODE_ENV !== "production" && env().SMS_PROVIDER === "console";
