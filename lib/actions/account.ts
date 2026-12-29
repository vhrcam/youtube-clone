"use server";

import { cookies } from "next/headers";
import { access, DENIED } from "../access";
import { accountTokens, activateToken, actAs, endSession, setThemeCookie, tokenFor } from "../auth";
import { run } from "../db";
import { memberRole } from "../members";
import { checkPassword } from "../password";
import { deleteChannel, hideChannel, restoreChannel } from "../removal";
import { RESTRICTED_COOKIE } from "../restricted";
import { can } from "../roles";
import { viewer } from "../session";

export async function signOut() {
  await endSession();
}

export async function setTheme(theme: "device" | "dark" | "light") {
  if (!["device", "dark", "light"].includes(theme)) return;
  const me = await viewer();
  if (me) await run("update users set theme = ? where id = ?", [theme, me.id]);
  await setThemeCookie(theme);
}

export async function switchAccount(userId: string, channelId: string | null = null) {
  const tokens = await accountTokens();
  const token = await tokenFor(userId, tokens);
  if (!token) return { error: "Sign in again to use this account" };
  const role = channelId ? await memberRole(channelId, userId) : null;
  if (channelId && !role) return { error: "You don't have access to this channel anymore" };
  await actAs(channelId, token);
  const { rows } = await run("select theme from users where id = coalesce((select user_id from channels where id = ? and ? = 'owner'), ?)", [channelId, role, userId]);
  await activateToken(token, tokens, (rows[0]?.theme as string | undefined) ?? "device");
  return { ok: true as const, studio: Boolean(role) && !can(role, "edit") };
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

export async function setChannelHidden(hide: boolean) {
  const me = await access("own");
  if (!me) return { error: DENIED };
  if (hide) await hideChannel(me.channel.id);
  else await restoreChannel(me.channel.id);
  return { ok: true as const };
}

async function passwordMatches(userId: string, password: string) {
  const { rows } = await run("select password_hash from users where id = ?", [userId]);
  return Boolean(rows[0]) && (await checkPassword(password, rows[0].password_hash as string));
}

export async function verifyPassword(password: string) {
  const me = await viewer();
  return Boolean(me) && (await passwordMatches(me!.loginId, password));
}

export async function removeContent(password: string, mode: "hide" | "delete") {
  const me = await access("own");
  if (!me) return { error: DENIED };
  if (!(await passwordMatches(me.loginId, password))) return { error: "Your session ended. Verify it's you again." };
  if (mode === "hide") await hideChannel(me.channel.id);
  else {
    await deleteChannel(me.channel.id, me.id);
    await run("delete from users where id = ? and brand_of is not null", [me.id]);
  }
  return { ok: true as const };
}
