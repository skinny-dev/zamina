import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "../db/client";
import type { User } from "../db/schema";
import { env } from "./env";
import { canOpen, homeOf, type Area } from "./roles";
import { createSession, endSession, findSessionUser } from "./session";

const COOKIE = "zamina_session";

export const currentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? findSessionUser(db(), token) : null;
});

/** Call in every page and every action of an area: a layout alone does not protect them. */
export async function requireArea(area: Area): Promise<User> {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (!canOpen(user.role, area)) redirect(homeOf(user.role));
  return user;
}

export async function signIn(user: User) {
  const { token, expiresAt } = await createSession(db(), user);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env().SITE_URL.startsWith("https://"),
    path: "/",
    expires: expiresAt,
  });
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await endSession(db(), token);
  jar.delete(COOKIE);
}

/** The last entry is the one our own proxy added; the ones before it can be made up by the visitor. */
export async function clientIp(): Promise<string | null> {
  if (!env().TRUST_PROXY) return null;
  return (await headers()).get("x-forwarded-for")?.split(",").at(-1)?.trim() || null;
}
