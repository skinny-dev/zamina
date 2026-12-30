import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { and, count, eq, isNull, lt } from "drizzle-orm";
import type { Db } from "../db/connect";
import { files, type User } from "../db/schema";

const MB = 1024 * 1024;
export const UPLOAD = { bytes: 20 * MB, waiting: 60, keepDays: 7 } as const;
const TYPES: Record<string, string> = {
  pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic",
  dwg: "application/octet-stream", dxf: "application/octet-stream", kml: "application/octet-stream", kmz: "application/octet-stream",
  zip: "application/zip", doc: "application/octet-stream", docx: "application/octet-stream", xlsx: "application/octet-stream",
};
const extension = (name: string) => path.extname(name).slice(1).toLowerCase();
export const typeOf = (name: string) => TYPES[extension(name)] ?? "application/octet-stream";
const place = (dir: string, id: string) => path.join(/* turbopackIgnore: true */ dir, id);

export type UploadResult = { ok: true; id: string; name: string } | { ok: false; reason: "type" | "size" | "many" };

/** Keeps a file under its id, so the name a person gave it never becomes a path. */
export async function saveUpload(db: Db, dir: string, user: Pick<User, "id">, file: File, now = new Date()): Promise<UploadResult> {
  const name = file.name.replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069/\\]/g, "").slice(-150);
  if (!TYPES[extension(name)]) return { ok: false, reason: "type" };
  if (!file.size || file.size > UPLOAD.bytes) return { ok: false, reason: "size" };

  // Uploads whose request was never sent are cleared after a week.
  const old = await db.delete(files).where(and(isNull(files.caseId), lt(files.createdAt, new Date(now.getTime() - UPLOAD.keepDays * 86_400_000)))).returning();
  await Promise.all(old.map((f) => rm(place(dir, f.id), { force: true })));
  const [waiting] = await db.select({ n: count() }).from(files).where(and(eq(files.ownerId, user.id), isNull(files.caseId)));
  if (waiting!.n >= UPLOAD.waiting) return { ok: false, reason: "many" };

  const id = randomUUID();
  await mkdir(dir, { recursive: true });
  await writeFile(place(dir, id), Buffer.from(await file.arrayBuffer()));
  await db.insert(files).values({ id, ownerId: user.id, name, size: file.size, createdAt: now });
  return { ok: true, id, name };
}

export const readUpload = (dir: string, id: string) => readFile(place(dir, id));
