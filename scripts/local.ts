/**
 * Runs Zamina on this computer with nothing to install but Node.js: the first run writes .env.local,
 * makes the built-in database and its test accounts, and every run starts the site on one port.
 */
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import { connect as dial } from "node:net";
import { connect } from "../src/db/connect";
import { seedLocal } from "../src/db/seed";
import { parseEnv } from "../src/lib/env";
import { VILLAGE_FILE } from "../src/lib/village";

const PORT = 4310;
const HOST = "127.0.0.1"; // codes are shown on the page, so other computers on the network must not reach it
const ADDRESS = `http://localhost:${PORT}`;
const ENV_FILE = ".env.local";

// The built-in database may be open in one process only, so a second start stops here.
const busy = await new Promise<boolean>((done) => {
  const socket = dial(PORT, HOST, () => { socket.destroy(); done(true); });
  socket.on("error", () => done(false));
});
if (busy) {
  console.log(`\nPort ${PORT} is in use. If Zamina is already running, open ${ADDRESS}\n`);
  process.exit(1);
}

if (!existsSync(ENV_FILE)) {
  writeFileSync(
    ENV_FILE,
    `# Settings of this computer only. Git ignores this file; never send it to anyone.
# If a change does not show, close Zamina and start it again.

# Neshan (platform.neshan.org)
# 1) Web map key
NEXT_PUBLIC_NESHAN_MAP_KEY=
# 2) Service key, with Search enabled
NESHAN_API_KEY=

AUTH_SECRET=${randomBytes(32).toString("hex")}
`,
  );
  console.log(`${ENV_FILE} was made. Put your Neshan keys in it.`);
}
// Next reads the file by itself, and again after each edit. Handing it our copy would freeze the values.
const inherited = { ...process.env };
process.loadEnvFile(ENV_FILE);
if (!existsSync(VILLAGE_FILE)) {
  await import("./sample-data.mjs");
  console.log("No land data was found, so an invented village was made.");
}

const env = parseEnv({ ...process.env, NODE_ENV: "development" });
const { db, migrate, close } = connect(env.DATABASE_URL, 1);
await migrate();
if (env.SMS_PROVIDER === "console") await seedLocal(db);
await close();
for (const [name, what] of [["NEXT_PUBLIC_NESHAN_MAP_KEY", "street map"], ["NESHAN_API_KEY", "place search"]])
  console.log(`${process.env[name]?.trim() ? "on " : "off"}  Neshan ${what} (${name})`);

const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-p", String(PORT), "-H", HOST], { stdio: "inherit", env: inherited });
next.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => next.kill(signal));

for (let i = 0; i < 90; i++) {
  await new Promise((r) => setTimeout(r, 1000));
  const up = await fetch(`http://${HOST}:${PORT}/api/health`).then((r) => r.ok, () => false);
  if (!up) continue;
  console.log(`\nZamina is ready: ${ADDRESS}\nTo stop it, press Ctrl+C.\n`);
  const [open, args] = process.platform === "win32" ? ["cmd", ["/c", "start", "", ADDRESS]] : process.platform === "darwin" ? ["open", [ADDRESS]] : ["", []];
  if (open && !process.env.CI) spawn(open as string, args as string[], { stdio: "ignore" }).on("error", () => {});
  break;
}
