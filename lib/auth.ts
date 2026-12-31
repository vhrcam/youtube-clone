import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { run } from "./db";
import { hashPassword } from "./password";
import { normalizePhone } from "./phone";

export { checkPassword, hashPassword } from "./password";

export const SESSION_COOKIE = "session";
export const ACCOUNTS_COOKIE = "accounts";
export const THEME_COOKIE = "theme";
const DAY = 86_400_000;

export const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export async function findLogin(login: string) {
  const email = normalizeEmail(login);
  const { rows } = await run(
    "select id, password_hash, theme, first_name from users where (email = ? or phone = ?) and brand_of is null order by email = ? desc limit 1",
    [email, normalizePhone(login), email],
  );
  const r = rows[0];
  return r ? { id: r.id as string, passwordHash: r.password_hash as string, theme: r.theme as string, firstName: r.first_name as string } : null;
}

export type NewUser = { firstName: string; lastName: string; email: string; password: string; birthday: string; gender: string };

export async function createUser(u: NewUser) {
  const id = randomUUID();
  await run(
    "insert into users (id, email, password_hash, first_name, last_name, birthday, gender, created_at) values (?, ?, ?, ?, ?, ?, ?, ?)",
    [id, normalizeEmail(u.email), await hashPassword(u.password), u.firstName, u.lastName, u.birthday, u.gender, Date.now()],
  );
  return id;
}

const sessionCookie = { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 180 * 86_400 } as const;

export async function accountTokens() {
  const jar = await cookies();
  const current = jar.get(SESSION_COOKIE)?.value;
  const list = (jar.get(ACCOUNTS_COOKIE)?.value ?? "").split(".").filter(Boolean);
  return [...new Set(current ? [current, ...list] : list)];
}

export async function activateToken(token: string, tokens: string[], theme: string) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, sessionCookie);
  jar.set(ACCOUNTS_COOKIE, [...new Set([token, ...tokens])].join("."), sessionCookie);
  await setThemeCookie(theme);
}

export async function actAs(channelId: string | null, token?: string) {
  const session = token ?? (await cookies()).get(SESSION_COOKIE)?.value;
  if (session) await run("update sessions set channel_id = ? where id = ?", [channelId, tokenHash(session)]);
}

export async function tokenFor(userId: string, tokens: string[]) {
  if (!tokens.length) return null;
  const { rows } = await run(
    `select id from sessions where user_id = ? and expires_at > strftime('%s', 'now') * 1000 and id in (${tokens.map(() => "?").join(", ")})`,
    [userId, ...tokens.map(tokenHash)],
  );
  return tokens.find((t) => rows.some((r) => r.id === tokenHash(t))) ?? null;
}

export async function startSession(userId: string, theme = "device", add = false) {
  const kept = add ? await accountTokens() : [];
  if (!add) await endSession();
  const existing = await tokenFor(userId, kept);
  const now = Date.now();
  if (existing) {
    await run("update sessions set verified_at = ? where id = ?", [now, tokenHash(existing)]);
    return activateToken(existing, kept, theme);
  }
  const token = randomBytes(32).toString("base64url");
  await run("insert into sessions (id, user_id, expires_at, created_at, verified_at, user_agent) values (?, ?, ?, ?, ?, ?)", [
    tokenHash(token),
    userId,
    now + 180 * DAY,
    now,
    now,
    (await headers()).get("user-agent"),
  ]);
  await activateToken(token, kept, theme);
}

export async function setThemeCookie(theme: string) {
  (await cookies()).set(THEME_COOKIE, theme, { sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
}

export async function endSession() {
  const tokens = await accountTokens();
  if (tokens.length) await run(`delete from sessions where id in (${tokens.map(() => "?").join(", ")})`, tokens.map(tokenHash));
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  jar.delete(ACCOUNTS_COOKIE);
}
