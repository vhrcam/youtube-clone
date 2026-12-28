import "server-only";
import { cookies } from "next/headers";
import { hashPassword, SESSION_COOKIE, tokenHash } from "./auth";
import { batch, run } from "./db";

const VERIFIED_FOR = 15 * 60_000;

export async function currentSession() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? tokenHash(token) : "";
}

export async function recentlyVerified() {
  const { rows } = await run("select 1 from sessions where id = ? and verified_at > ?", [await currentSession(), Date.now() - VERIFIED_FOR]);
  return rows.length > 0;
}

export async function setPassword(userId: string, password: string, keep = "") {
  const hash = await hashPassword(password);
  await batch([
    { sql: "update users set password_hash = ?, password_changed_at = ? where id = ?", args: [hash, Date.now(), userId] },
    { sql: "delete from sessions where user_id = ? and id != ?", args: [userId, keep] },
  ]);
}
