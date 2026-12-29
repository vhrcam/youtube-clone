import "server-only";
import { BRAND } from "./brand";
import { isEmail } from "./copyrightTypes";
import { run } from "./db";
import { mediaUrl } from "./media";
import { notify } from "./notifications";
import { premiumState } from "./purchases";
import type { Viewer } from "./session";

export const FAMILY_LIMIT = 5;
const INVITE_LASTS = 14 * 86_400_000;

type Row = Record<string, unknown>;
type Result = { error: string } | { ok: true };

export type FamilyPerson = { id: string; name: string | null; email: string; avatar: string | null; state: "manager" | "member" | "invited" | "expired"; expires: number };
export type FamilyGroup = { manages: boolean; active: boolean; left: number; people: FamilyPerson[] };
export type FamilyInvite = { ownerId: string; name: string; email: string; avatar: string | null };

const nameOf = (r: Row) => [r.first_name, r.last_name].filter(Boolean).join(" ");

async function hasFamilyPlan(userId: string) {
  const state = await premiumState(userId);
  return Boolean(state?.active && state.plan === "family");
}

export async function familyGroup(userId: string, now: number): Promise<FamilyGroup | null> {
  const [own, { rows: joined }] = await Promise.all([hasFamilyPlan(userId), run("select owner_id from family_members where user_id = ? and joined_at is not null", [userId])]);
  const owner = own || !joined[0] ? userId : (joined[0].owner_id as string);
  const manages = owner === userId;
  const [active, { rows }] = await Promise.all([
    manages ? own : hasFamilyPlan(owner),
    run(
      `select u.id, u.first_name, u.last_name, u.email, c.avatar_id, f.joined_at, f.invited_at
       from (select ?1 user_id, null joined_at, null invited_at
         union all select user_id, joined_at, invited_at from family_members where owner_id = ?1 and (joined_at is not null or ?2)) f
       join users u on u.id = f.user_id left join channels c on c.user_id = u.id
       order by u.id != ?1, f.joined_at is null, f.joined_at, f.invited_at`,
      [owner, manages ? 1 : 0],
    ),
  ]);
  if (manages && !active && !rows.some((r) => r.joined_at)) return null;
  const people = rows.map((r): FamilyPerson => {
    const expires = Number(r.invited_at) + INVITE_LASTS;
    const state = r.id === owner ? "manager" : r.joined_at ? "member" : expires > now ? "invited" : "expired";
    const known = state === "manager" || state === "member";
    return { id: r.id as string, name: known ? nameOf(r) : null, email: r.email as string, avatar: known ? mediaUrl(r.avatar_id as string | null) : null, state, expires };
  });
  return { manages, active, people, left: FAMILY_LIMIT - people.filter((p) => p.state === "member" || p.state === "invited").length };
}

export async function familyInvites(userId: string, now: number): Promise<FamilyInvite[]> {
  const { rows } = await run(
    `select u.id, u.first_name, u.last_name, u.email, c.avatar_id from family_members f join users u on u.id = f.owner_id left join channels c on c.user_id = u.id
     where f.user_id = ? and f.joined_at is null and f.invited_at > ? order by f.invited_at desc`,
    [userId, now - INVITE_LASTS],
  );
  const open = await Promise.all(rows.map((r) => hasFamilyPlan(r.id as string)));
  return rows.filter((_, i) => open[i]).map((r) => ({ ownerId: r.id as string, name: nameOf(r), email: r.email as string, avatar: mediaUrl(r.avatar_id as string | null) }));
}

export async function inviteToFamily(owner: Viewer, rawEmail: string): Promise<Result> {
  const email = rawEmail.trim().toLowerCase();
  if (!isEmail(email)) return { error: "Enter a valid email address" };
  if (email === owner.email) return { error: "You're already in this family group" };
  if (!(await hasFamilyPlan(owner.id))) return { error: "You need a family plan to invite people" };
  const { rows: found } = await run("select id from users where email = ?", [email]);
  if (!found[0]) return { error: "Couldn't find a Google Account with this email" };
  const now = Date.now();
  const { rowsAffected } = await run(
    `insert into family_members (owner_id, user_id, invited_at)
     select ?1, ?2, ?3 where (select count(*) from family_members where owner_id = ?1 and user_id != ?2 and (joined_at is not null or invited_at > ?4)) < ${FAMILY_LIMIT}
     on conflict (owner_id, user_id) do update set invited_at = excluded.invited_at where joined_at is null and invited_at <= ?4`,
    [owner.id, found[0].id, now, now - INVITE_LASTS],
  );
  if (rowsAffected) {
    await notify({ userId: found[0].id as string, type: "family_invite", actorChannelId: owner.channel?.id ?? null });
    return { ok: true };
  }
  const { rows: existing } = await run("select joined_at from family_members where owner_id = ? and user_id = ?", [owner.id, found[0].id]);
  if (!existing[0]) return { error: `You can invite up to ${FAMILY_LIMIT} people` };
  return { error: existing[0].joined_at ? "This person is already in your family group" : "You already invited this person" };
}

export async function joinFamily({ id: userId, channel }: Viewer, ownerId: string): Promise<Result> {
  const [own, open, { rows }] = await Promise.all([
    premiumState(userId),
    hasFamilyPlan(ownerId),
    run(
      `select birthday <= date('now', '-13 years') old_enough, exists (select 1 from family_members where user_id = ?1 and joined_at is not null) taken
       from users where id = ?1`,
      [userId],
    ),
  ]);
  if (!open) return { error: "This family plan has ended" };
  if (!rows[0]?.old_enough) return { error: "You need to be 13 or older to join a family group" };
  if (rows[0].taken) return { error: "Leave your current family group before you join another one" };
  if (own?.active && own.plan === "family") return { error: "You already manage a family group" };
  if (own?.active && own.renews) return { error: `Cancel your own ${BRAND} Premium membership before you join a family group` };
  const now = Date.now();
  const { rowsAffected } = await run(
    `update family_members set joined_at = ?3 where owner_id = ?1 and user_id = ?2 and joined_at is null and invited_at > ?4
       and not exists (select 1 from family_members where user_id = ?2 and joined_at is not null)`,
    [ownerId, userId, now, now - INVITE_LASTS],
  );
  if (!rowsAffected) return { error: "This invitation has expired" };
  await run("delete from family_members where owner_id = ?", [userId]);
  await notify({ userId: ownerId, type: "family_joined", actorChannelId: channel?.id ?? null });
  return { ok: true };
}
