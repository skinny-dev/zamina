import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

export const TEST_URL = process.env.TEST_DATABASE_URL ?? "postgres://zamina:zamina@localhost:5432/zamina_test";

export default async function setup() {
  if (!new URL(TEST_URL).pathname.endsWith("_test")) throw new Error("The test database name must end with _test");
  const client = postgres(TEST_URL, { max: 1, onnotice: () => {} });
  await client`drop schema if exists drizzle cascade`;
  await client`drop schema public cascade`;
  await client`create schema public`;
  await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
  await client.end();
}
