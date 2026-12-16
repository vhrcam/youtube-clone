"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { accountTokens, activateToken, endSession, setThemeCookie, tokenFor } from "../auth";
import { run } from "../db";
import { RESTRICTED_COOKIE } from "../restricted";
import { viewer } from "../session";

export async function signOut() {
  await endSession();
  redirect("/");
}

export async function setTheme(theme: "device" | "dark" | "light") {
  if (!["device", "dark", "light"].includes(theme)) return;
  const me = await viewer();
  if (me) await run("update users set theme = ? where id = ?", [theme, me.id]);
  await setThemeCookie(theme);
}

export async function switchAccount(userId: string) {
  const tokens = await accountTokens();
  const token = await tokenFor(userId, tokens);
  if (!token) return { error: "Sign in again to use this account" };
  const { rows } = await run("select theme from users where id = ?", [userId]);
  await activateToken(token, tokens, (rows[0]?.theme as string | undefined) ?? "device");
  return { ok: true as const };
}

export async function setRestrictedMode(on: boolean) {
  const jar = await cookies();
  if (on) jar.set(RESTRICTED_COOKIE, "1", { sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  else jar.delete(RESTRICTED_COOKIE);
}

export async function setLocation(code: string) {
  if (!/^[A-Z]{2}$/.test(code)) return;
  (await cookies()).set("gl", code, { sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
}
