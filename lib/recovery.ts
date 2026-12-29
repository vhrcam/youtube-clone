import "server-only";
import { createHash, randomBytes, randomInt } from "node:crypto";
import { normalizeEmail } from "./auth";
import { batch, run } from "./db";
import { newId } from "./ids";
import { mediaUrl } from "./media";
import { normalizePhone } from "./phone";

const MINUTE = 60_000;
const LIFE = 10 * MINUTE;
const TRIES = 5;
const PER_HOUR = 5;
const LIVE = process.env.NODE_ENV === "production";

export type Account = { id: string; email: string; name: string; avatar: string | null; recoveryEmail: string | null; phone: string | null; theme: string; passwordHash: string };

const USER = "select u.*, (select avatar_id from channels where user_id = u.id order by created_at limit 1) avatar_id from users u";

const toAccount = (r: Record<string, unknown>): Account => ({
  id: r.id as string,
  email: r.email as string,
  name: [r.first_name, r.last_name].filter(Boolean).join(" "),
  avatar: mediaUrl(r.avatar_id as string | null),
  recoveryEmail: r.recovery_email as string | null,
  phone: r.phone as string | null,
  theme: r.theme as string,
  passwordHash: r.password_hash as string,
});

export async function accountFor(login: string) {
  const { rows } = await run(`${USER} where (u.email = ? or u.phone = ?) and u.brand_of is null order by u.email = ? desc limit 1`, [normalizeEmail(login), normalizePhone(login), normalizeEmail(login)]);
  return rows[0] ? toAccount(rows[0]) : null;
}

export async function accountsNamed(contact: string, first: string, last: string) {
  const email = normalizeEmail(contact);
  const { rows } = await run(
    `${USER} where (u.email = ? or u.recovery_email = ? or u.phone = ?) and lower(u.first_name) = lower(?) and lower(u.last_name) = lower(?) and u.brand_of is null order by u.created_at limit 10`,
    [email, email, normalizePhone(contact), first.trim(), last.trim()],
  );
  return rows.map(toAccount);
}

const seal = (kind: "code" | "ticket", id: string, secret: string, about: string) => createHash("sha256").update(JSON.stringify([kind, id, secret, about])).digest("hex");

export async function sendCode(userId: string, about = "") {
  const now = Date.now();
  const { rows } = await run("select count(*) n from recovery_codes where user_id = ? and created_at > ?", [userId, now - 60 * MINUTE]);
  if (Number(rows[0].n) >= PER_HOUR) return null;
  const id = newId();
  const code = String(randomInt(1_000_000)).padStart(6, "0");
  await batch([
    { sql: "update recovery_codes set expires_at = 0 where user_id = ?", args: [userId] },
    { sql: "insert into recovery_codes (id, user_id, code_hash, expires_at, created_at) values (?, ?, ?, ?, ?)", args: [id, userId, seal("code", id, code, about), now + LIFE, now] },
  ]);
  if (LIVE) console.log(`Verification code for account ${userId}: ${code}`);
  return { id, code: LIVE ? null : code };
}

export async function checkCode(id: string, code: string, about = "") {
  const now = Date.now();
  const { rowsAffected: open } = await run("update recovery_codes set tries = tries + 1 where id = ? and tries < ? and expires_at > ?", [id, TRIES, now]);
  if (!open) return { error: "expired" as const };
  const ticket = randomBytes(32).toString("base64url");
  const { rowsAffected: right } = await run("update recovery_codes set code_hash = ?, expires_at = ? where id = ? and code_hash = ?", [
    seal("ticket", id, ticket, about),
    now + LIFE,
    id,
    seal("code", id, code, about),
  ]);
  return right ? { ticket } : { error: "wrong" as const };
}

export async function ticketOwner(id: string, ticket: string, about = "") {
  const { rows } = await run(`${USER} join recovery_codes r on r.user_id = u.id where r.id = ? and r.code_hash = ? and r.expires_at > ?`, [id, seal("ticket", id, ticket, about), Date.now()]);
  return rows[0] ? toAccount(rows[0]) : null;
}

export const spendTicket = async (id: string) => (await run("update recovery_codes set expires_at = 0 where id = ? and expires_at > 0", [id])).rowsAffected > 0;
