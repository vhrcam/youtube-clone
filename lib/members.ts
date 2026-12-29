import "server-only";
import { run } from "./db";
import { newId } from "./ids";
import { mediaUrl } from "./media";
import { notify } from "./notifications";
import { INVITABLE, type Role } from "./roles";

const DAY = 86_400_000;
const INVITE_DAYS = 30;
const MAX_MEMBERS = 100;

export type Member = { id: string; name: string | null; email: string; avatar: string | null; role: Role; daysLeft: number | null; you: boolean };

const fullName = (r: Record<string, unknown>) => (r.channel_name as string | null) ?? [r.first_name, r.last_name].filter(Boolean).join(" ");
const daysLeft = (sentAt: unknown, now: number) => Math.max(0, Math.ceil((Number(sentAt) + INVITE_DAYS * DAY - now) / DAY));

export async function channelMembers(channelId: string, viewerId: string, now: number): Promise<Member[]> {
  const [owner, members] = await Promise.all([
    run("select o.id, o.email, u.first_name, u.last_name, c.name channel_name, c.avatar_id from channels c join users u on u.id = c.user_id join users o on o.id = coalesce(u.brand_of, u.id) where c.id = ?", [channelId]),
    run(
      `select m.id, m.email, m.role, m.created_at, m.accepted_at, u.id user_id, u.first_name, u.last_name, c.name channel_name, c.avatar_id
       from channel_members m left join users u on u.id = m.user_id left join channels c on c.user_id = u.id
       where m.channel_id = ? and m.role != 'owner' order by m.accepted_at is null, m.created_at`,
      [channelId],
    ),
  ]);
  return [
    ...owner.rows.map((r) => ({ id: "owner", name: fullName(r), email: r.email as string, avatar: mediaUrl(r.avatar_id as string | null), role: "owner" as const, daysLeft: null, you: r.id === viewerId })),
    ...members.rows.map((r) => {
      const joined = r.accepted_at != null;
      return {
        id: r.id as string,
        name: joined ? fullName(r) : null,
        email: r.email as string,
        avatar: joined ? mediaUrl(r.avatar_id as string | null) : null,
        role: r.role as Role,
        daysLeft: joined ? null : daysLeft(r.created_at, now),
        you: joined && r.user_id === viewerId,
      };
    }),
  ];
}

export async function inviteMember(channelId: string, rawEmail: string, role: Role): Promise<{ error: string } | { ok: true }> {
  const email = rawEmail.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Enter a valid email address" };
  if (!INVITABLE.includes(role)) return { error: "Choose an access level" };
  const [{ rows: users }, { rows: members }, { rows: owner }] = await Promise.all([
    run("select id from users where email = ?", [email]),
    run("select id, email, accepted_at from channel_members where channel_id = ?", [channelId]),
    run("select user_id from channels where id = ?", [channelId]),
  ]);
  const user = users[0]?.id as string | undefined;
  const existing = members.find((m) => m.email === email);
  if (existing?.accepted_at != null || (user && owner[0]?.user_id === user)) return { error: "This person already has access" };
  if (!existing && members.length >= MAX_MEMBERS) return { error: `You can invite up to ${MAX_MEMBERS} people` };
  if (existing) await run("delete from channel_members where id = ?", [existing.id]);
  const id = newId();
  await run("insert into channel_members (id, channel_id, email, role, created_at) values (?, ?, ?, ?, ?)", [id, channelId, email, role, Date.now()]);
  if (user) await notify({ userId: user, type: "channel_invite", actorChannelId: channelId, inviteId: id });
  return { ok: true };
}

export async function setMemberRole(channelId: string, id: string, role: Role) {
  if (INVITABLE.includes(role)) await run("update channel_members set role = ? where id = ? and channel_id = ?", [role, id, channelId]);
}

export async function removeMember(channelId: string, id: string) {
  await run("delete from channel_members where id = ? and channel_id = ?", [id, channelId]);
}

export async function leaveChannel(channelId: string, userId: string) {
  await run("delete from channel_members where channel_id = ? and user_id = ?", [channelId, userId]);
}

export async function memberRole(channelId: string, userId: string) {
  const { rows } = await run("select role from channel_members where channel_id = ? and user_id = ? and accepted_at is not null", [channelId, userId]);
  return (rows[0]?.role as Role | undefined) ?? null;
}

export type ChannelInvite = { id: string; email: string; role: Role; accepted: boolean; expired: boolean; channel: { id: string; name: string; handle: string; avatar: string | null } };

export async function channelInvite(id: string, now: number): Promise<ChannelInvite | null> {
  const { rows } = await run(
    `select m.id, m.email, m.role, m.created_at, m.accepted_at, c.id channel_id, c.name, c.handle, c.avatar_id
     from channel_members m join channels c on c.id = m.channel_id where m.id = ?`,
    [id],
  );
  const r = rows[0];
  return r
    ? {
        id,
        email: r.email as string,
        role: r.role as Role,
        accepted: r.accepted_at != null,
        expired: r.accepted_at == null && daysLeft(r.created_at, now) === 0,
        channel: { id: r.channel_id as string, name: r.name as string, handle: r.handle as string, avatar: mediaUrl(r.avatar_id as string | null) },
      }
    : null;
}

export async function answerInvite(id: string, user: { id: string; email: string }, accept: boolean) {
  const invite = await channelInvite(id, Date.now());
  if (!invite || invite.accepted || invite.expired || invite.email !== user.email) return null;
  if (accept) await run("update channel_members set user_id = ?, accepted_at = ? where id = ?", [user.id, Date.now(), id]);
  else await run("delete from channel_members where id = ?", [id]);
  return invite.channel;
}
