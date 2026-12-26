import { sql } from "drizzle-orm";
import { bigint, boolean, check, index, integer, jsonb, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { ROLES } from "../lib/roles";
import type { DocState, Status } from "../studio/flow";
import type { LandRef } from "../studio/land";
import type { PlanShape } from "../studio/plan";
import type { Pro } from "../studio/pro";

export const roleEnum = pgEnum("role", ROLES);
const at = (name: string) => timestamp(name, { withTimezone: true });

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    phone: text("phone").notNull().unique(),
    name: text("name"),
    email: text("email"),
    city: text("city"),
    /** Whether the person wants an SMS at each step of a case. */
    sms: boolean("sms").notNull().default(true),
    savedLands: jsonb("saved_lands").$type<LandRef[]>().notNull().default([]),
    /** Messages up to this moment have been read. */
    seenAt: at("seen_at"),
    role: roleEnum("role").notNull().default("CUSTOMER"),
    active: boolean("active").notNull().default(true),
    createdAt: at("created_at").notNull().defaultNow(),
  },
  (t) => [check("users_phone_format", sql`${t.phone} ~ '^09[0-9]{9}$'`)],
);

export const otpCodes = pgTable(
  "otp_codes",
  {
    id: uuid("id").primaryKey(),
    phone: text("phone").notNull(),
    codeHash: text("code_hash").notNull(),
    ip: text("ip"),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: at("expires_at").notNull(),
    consumedAt: at("consumed_at"),
    createdAt: at("created_at").notNull(),
  },
  (t) => [index("otp_phone_created").on(t.phone, t.createdAt), index("otp_ip_created").on(t.ip, t.createdAt)],
);

export const sessions = pgTable(
  "sessions",
  {
    /** SHA-256 of the cookie token; the token itself is never stored. */
    tokenHash: text("token_hash").primaryKey(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    expiresAt: at("expires_at").notNull(),
    createdAt: at("created_at").notNull(),
  },
  (t) => [index("sessions_user").on(t.userId)],
);

/** One order, from the request to the delivered report. Its steps are in src/studio/flow.ts. */
export const cases = pgTable(
  "cases",
  {
    id: integer("id").primaryKey().generatedByDefaultAsIdentity({ startWith: 1001 }),
    customerId: uuid("customer_id").notNull().references(() => users.id),
    expertId: uuid("expert_id").references(() => users.id),
    service: text("service").notNull(),
    status: text("status").$type<Status>().notNull(),
    land: jsonb("land").$type<LandRef>().notNull(),
    docs: jsonb("docs").$type<Record<string, DocState>>().notNull().default({}),
    note: text("note").notNull().default(""),
    parts: jsonb("parts").$type<string[]>().notNull().default([]),
    clientRole: text("client_role"),
    /** Toman. */
    price: bigint("price", { mode: "number" }),
    payFailed: boolean("pay_failed").notNull().default(false),
    ask: text("ask"),
    opinion: text("opinion"),
    returned: text("returned"),
    pro: jsonb("pro").$type<Partial<Pro>>(),
    track: text("track").unique(),
    sample: boolean("sample").notNull().default(false),
    createdAt: at("created_at").notNull().defaultNow(),
  },
  (t) => [index("cases_customer").on(t.customerId), index("cases_expert").on(t.expertId), index("cases_status").on(t.status)],
);

export const caseEvents = pgTable(
  "case_events",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    caseId: integer("case_id").notNull().references(() => cases.id, { onDelete: "cascade" }),
    actorId: uuid("actor_id").references(() => users.id),
    at: at("at").notNull(),
    text: text("text").notNull(),
    /** The customer is told about this one. */
    sms: boolean("sms").notNull().default(false),
    /** For Zamina's team only. */
    internal: boolean("internal").notNull().default(false),
  },
  (t) => [index("case_events_case").on(t.caseId)],
);

/** An uploaded document. The bytes are in FILES_DIR under the same id. */
export const files = pgTable(
  "files",
  {
    id: uuid("id").primaryKey(),
    ownerId: uuid("owner_id").notNull().references(() => users.id),
    /** Empty until the request it was uploaded for is sent. */
    caseId: integer("case_id").references(() => cases.id),
    name: text("name").notNull(),
    size: integer("size").notNull(),
    createdAt: at("created_at").notNull().defaultNow(),
  },
  (t) => [index("files_owner").on(t.ownerId), index("files_case").on(t.caseId)],
);

/** A plan the team added to the map's layers. */
export const plans = pgTable("plans", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  shapes: jsonb("shapes").$type<PlanShape[]>().notNull(),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: at("created_at").notNull().defaultNow(),
});

export type User = typeof users.$inferSelect;
export type CaseRow = typeof cases.$inferSelect;
