import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { run } from "./db";
import { hashPassword } from "./password";

export { checkPassword, hashPassword } from "./password";

export const SESSION_COOKIE = "session";
export const THEME_COOKIE = "theme";
const DAY = 86_400_000;

export const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export async function findLogin(email: string) {
  const { rows } = await run("select id, password_hash, theme, first_name from users where email = ?", [normalizeEmail(email)]);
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

export async function startSession(userId: string, theme = "device") {
  await endSession();
  const token = randomBytes(32).toString("base64url");
  const expires = Date.now() + 180 * DAY;
  await run("insert into sessions (id, user_id, expires_at, created_at) values (?, ?, ?, ?)", [tokenHash(token), userId, expires, Date.now()]);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(expires),
  });
  await setThemeCookie(theme);
}

export async function setThemeCookie(theme: string) {
  (await cookies()).set(THEME_COOKIE, theme, { sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await run("delete from sessions where id = ?", [tokenHash(token)]);
  jar.delete(SESSION_COOKIE);
}
