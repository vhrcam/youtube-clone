import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { hashPassword, SESSION_COOKIE, tokenHash } from "./auth";
import { batch, run } from "./db";
import { deviceOf } from "./device";
import { loginViewer as viewer } from "./session";

const VERIFIED_FOR = 15 * 60_000;

export async function currentSession() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? tokenHash(token) : "";
}

export async function recentlyVerified() {
  const { rows } = await run("select 1 from sessions where id = ? and verified_at > ?", [await currentSession(), Date.now() - VERIFIED_FOR]);
  return rows.length > 0;
}

export async function accountOwner(path: string, sensitive = false) {
  await connection();
  const me = await viewer();
  if (!me) redirect(`/signin?${new URLSearchParams({ next: path })}`);
  if (sensitive && !(await recentlyVerified())) redirect(`/signin/challenge?${new URLSearchParams({ next: path })}`);
  return me;
}

export async function accountInfo(userId: string) {
  const { rows } = await run(
    `select email, first_name, last_name, birthday, gender, phone, recovery_email, coalesce(password_changed_at, created_at) password_at, password_changed_at,
       history_paused, ads_personalized from users where id = ?`,
    [userId],
  );
  const r = rows[0];
  return {
    email: r.email as string,
    first: r.first_name as string,
    last: r.last_name as string,
    birthday: r.birthday as string | null,
    gender: r.gender as string | null,
    phone: r.phone as string | null,
    recoveryEmail: r.recovery_email as string | null,
    passwordAt: Number(r.password_at),
    passwordChangedAt: r.password_changed_at === null ? null : Number(r.password_changed_at),
    historyOn: !r.history_paused,
    adsOn: Boolean(r.ads_personalized),
  };
}

export async function devices(userId: string) {
  const [current, { rows }] = await Promise.all([
    currentSession(),
    run("select id, user_agent, created_at from sessions where user_id = ? and expires_at > ? order by created_at desc", [userId, Date.now()]),
  ]);
  return rows.map((r) => ({ id: r.id as string, current: r.id === current, since: Number(r.created_at), ...deviceOf(r.user_agent as string | null) })).sort((a, b) => Number(b.current) - Number(a.current));
}

export type Device = Awaited<ReturnType<typeof devices>>[number];

export async function setPassword(userId: string, password: string, keep = "") {
  const hash = await hashPassword(password);
  await batch([
    { sql: "update users set password_hash = ?, password_changed_at = ? where id = ?", args: [hash, Date.now(), userId] },
    { sql: "delete from sessions where user_id = ? and id != ?", args: [userId, keep] },
  ]);
}
