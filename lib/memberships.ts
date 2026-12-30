import "server-only";
import { channelsOf } from "./access";
import { placeholders, run } from "./db";
import { newId } from "./ids";
import { publish } from "./live";
import { notify } from "./notifications";
import { mediaUrl } from "./media";
import { addMonths } from "./premium";
import { recordPurchase } from "./purchases";
import { requestTime } from "./time";

export const TENURES = [0, 1, 2, 6, 12, 24, 36, 48, 60];
export const BASE_PERKS = ["Loyalty badges next to your name in comments and live chat", "Custom emoji to use in comments and live chat"];

export const tenureLabel = (months: number) => {
  const tier = TENURES.findLast((t) => months >= t) ?? 0;
  if (!tier) return "New member";
  return tier < 12 ? `Member (${tier} month${tier > 1 ? "s" : ""})` : `Member (${tier / 12} year${tier > 12 ? "s" : ""})`;
};

export const monthsBetween = (since: number, now: number) => {
  const a = new Date(since);
  const b = new Date(now);
  return Math.max(0, (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() - (b.getDate() < a.getDate() ? 1 : 0));
};

export type Level = { id: string; name: string; price: number; perks: string[]; image: string | null; position: number };
export type Membership = { channelId: string; levelId: string; level: string; position: number; price: number; since: number; changedAt: number; renewsAt: number; renews: boolean; months: number; giftedBy: string | null };
export type MemberBadge = { url: string; label: string; months: number; level: string };

const toLevel = (r: Record<string, unknown>): Level => ({
  id: r.id as string,
  name: r.name as string,
  price: Number(r.price),
  perks: JSON.parse((r.perks as string) || "[]"),
  image: mediaUrl(r.image_id as string | null),
  position: Number(r.position),
});

export async function channelLevels(channelId: string) {
  const { rows } = await run("select id, name, price, perks, image_id, position from membership_levels where channel_id = ? order by position, price", [channelId]);
  return rows.map(toLevel);
}

export async function membershipsOpen(channelId: string) {
  const { rows } = await run("select memberships_on, (select count(*) from membership_levels where channel_id = c.id) levels from channels c where id = ?", [channelId]);
  return Boolean(rows[0]?.memberships_on) && Number(rows[0]?.levels) > 0;
}

const ACTIVE = "(m.cancelled_at is null or m.renews_at > ?)";

async function settle(where: string, args: (string | number)[], now: number) {
  const { rows } = await run(
    `select m.user_id, m.channel_id, m.renews_at, l.name, l.price, c.name channel_name from memberships m
     join membership_levels l on l.id = m.level_id join channels c on c.id = m.channel_id
     where ${where} and m.cancelled_at is null and m.renews_at <= ?`,
    [...args, now],
  );
  for (const r of rows) {
    const from = Number(r.renews_at);
    const charges: number[] = [];
    let next = from;
    while (next <= now) {
      charges.push(next);
      next = addMonths(next, 1);
    }
    const { rowsAffected } = await run("update memberships set renews_at = ? where user_id = ? and channel_id = ? and renews_at = ?", [next, r.user_id as string, r.channel_id as string, from]);
    if (!rowsAffected) continue;
    for (const at of charges)
      await recordPurchase({ userId: r.user_id as string, kind: "membership", item: `${r.channel_name} membership: ${r.name}`, amount: Number(r.price), channelId: r.channel_id as string, at });
  }
}

const toMembership = (r: Record<string, unknown>, now: number): Membership => ({
  channelId: r.channel_id as string,
  levelId: r.level_id as string,
  level: r.name as string,
  position: Number(r.position),
  price: Number(r.price),
  since: Number(r.started_at),
  changedAt: Number(r.changed_at),
  renewsAt: Number(r.renews_at),
  renews: r.cancelled_at == null,
  months: monthsBetween(Number(r.started_at), now),
  giftedBy: (r.gifter_name as string | null) ?? null,
});

const MEMBERSHIP_COLUMNS = `m.channel_id, m.level_id, m.started_at, m.renews_at, m.cancelled_at, max(coalesce(m.updated_at, 0), m.started_at) changed_at, l.name, l.position, l.price,
  (select coalesce(gc.name, gu.first_name || ' ' || gu.last_name) from users gu left join channels gc on gc.user_id = gu.id where gu.id = m.gifted_by) gifter_name`;

export async function membership(userId: string | null | undefined, channelId: string): Promise<Membership | null> {
  if (!userId) return null;
  const now = await requestTime();
  await settle("m.user_id = ? and m.channel_id = ?", [userId, channelId], now);
  const { rows } = await run(
    `select ${MEMBERSHIP_COLUMNS} from memberships m join membership_levels l on l.id = m.level_id where m.user_id = ? and m.channel_id = ? and ${ACTIVE}`,
    [userId, channelId, now],
  );
  return rows[0] ? toMembership(rows[0], now) : null;
}

export async function userMemberships(userId: string) {
  const now = await requestTime();
  await settle("m.user_id = ?", [userId], now);
  const { rows } = await run(
    `select ${MEMBERSHIP_COLUMNS}, c.name channel_name, c.handle, c.avatar_id from memberships m
     join membership_levels l on l.id = m.level_id join channels c on c.id = m.channel_id
     where m.user_id = ? and ${ACTIVE} order by m.started_at desc`,
    [userId, now],
  );
  return rows.map((r) => ({ ...toMembership(r, now), channel: { name: r.channel_name as string, handle: r.handle as string, avatar: mediaUrl(r.avatar_id as string | null) } }));
}

export async function channelMembers(channelId: string) {
  const now = await requestTime();
  await settle("m.channel_id = ?", [channelId], now);
  const { rows } = await run(
    `select ${MEMBERSHIP_COLUMNS}, u.first_name, u.last_name, a.name author_name, a.handle, a.avatar_id from memberships m
     join membership_levels l on l.id = m.level_id join users u on u.id = m.user_id left join channels a on a.user_id = m.user_id
     where m.channel_id = ? and ${ACTIVE} order by m.started_at desc`,
    [channelId, now],
  );
  return rows.map((r) => ({
    ...toMembership(r, now),
    name: (r.author_name as string | null) ?? [r.first_name, r.last_name].filter(Boolean).join(" "),
    handle: (r.handle as string | null) ?? null,
    avatar: mediaUrl(r.avatar_id as string | null),
  }));
}

async function customBadges(channelId: string) {
  const { rows } = await run("select months, image_id from member_badges where channel_id = ?", [channelId]);
  return new Map(rows.map((r) => [Number(r.months), mediaUrl(r.image_id as string)!]));
}

export const defaultBadge = (tier: number) => `/media/badge/${tier}`;

export async function channelBadges(channelId: string) {
  const custom = await customBadges(channelId);
  return TENURES.map((months) => ({ months, label: tenureLabel(months), url: custom.get(months) ?? defaultBadge(months), custom: custom.has(months) }));
}

export async function memberBadges(channelId: string, authorChannelIds: string[]): Promise<Record<string, MemberBadge>> {
  const ids = [...new Set(authorChannelIds)];
  if (!ids.length) return {};
  const now = await requestTime();
  const [{ rows }, custom] = await Promise.all([
    run(
      `select a.id author, m.started_at, l.name from channels a join memberships m on m.user_id = a.user_id and m.channel_id = ?
       join membership_levels l on l.id = m.level_id where a.id in (${placeholders(ids.length)}) and ${ACTIVE}`,
      [channelId, ...ids, now],
    ),
    customBadges(channelId),
  ]);
  const out: Record<string, MemberBadge> = {};
  for (const r of rows) {
    const months = monthsBetween(Number(r.started_at), now);
    const tier = TENURES.findLast((t) => months >= t) ?? 0;
    out[r.author as string] = { url: custom.get(tier) ?? defaultBadge(tier), label: tenureLabel(months), months, level: r.name as string };
  }
  return out;
}

const EMOJI_STEPS = [0, 0, 0, 0, 2, 5, 10, 15, 20, 30, 40, 50, 75, 100, 125, 150, 175, 200, 225, 250, 300, 350, 400, 450, 500, 600, 700, 800, 900, 1000, ...Array.from({ length: 19 }, (_, i) => 1200 + i * 200), 5000, 5000, 5000, 5000, 5000];
export const emojiSlots = (members: number) => EMOJI_STEPS.filter((n) => members >= n).length;

export async function channelEmoji(channelId: string) {
  const { rows } = await run("select id, name, image_id from channel_emoji where channel_id = ? order by created_at", [channelId]);
  return rows.map((r) => ({ id: r.id as string, name: r.name as string, url: mediaUrl(r.image_id as string)! }));
}

export async function canWatchMembersOnly(videoId: string, userId: string | null | undefined) {
  const { rows } = await run("select visibility, member_levels, channel_id from videos where id = ?", [videoId]);
  const r = rows[0];
  if (!r) return false;
  if (r.visibility !== "members" || (await channelsOf(userId)).has(r.channel_id as string)) return true;
  const m = await membership(userId, r.channel_id as string);
  if (!m) return false;
  const levels = r.member_levels ? (JSON.parse(r.member_levels as string) as string[]) : [];
  if (!levels.length) return true;
  const { rows: lowest } = await run(`select min(position) p from membership_levels where id in (${placeholders(levels.length)})`, levels);
  return lowest[0]?.p == null || m.position >= Number(lowest[0].p);
}

export async function joinState(channelId: string, viewerId: string | null | undefined) {
  if (!(await membershipsOpen(channelId))) return null;
  return { member: Boolean(await membership(viewerId, channelId)) };
}

export async function recognitionShelf(channelId: string, viewerId: string | null | undefined) {
  const now = await requestTime();
  const { rows: on } = await run("select recognition_on from channels where id = ?", [channelId]);
  if (!on[0]?.recognition_on) return null;
  const { rows } = await run(
    `select a.id, a.name, a.handle, a.avatar_id, m.user_id = ? mine from memberships m join channels a on a.user_id = m.user_id
     where m.channel_id = ? and ${ACTIVE} and a.hidden_at is null order by mine desc, random()`,
    [viewerId ?? "", channelId, now],
  );
  if (rows.length < 8) return null;
  return rows.slice(0, 14).map((r) => ({ id: r.id as string, name: r.name as string, handle: r.handle as string, avatar: mediaUrl(r.avatar_id as string | null) }));
}

export const GIFT_COUNTS = [5, 10, 20];

type ChatAuthor = { id: string; handle: string; name: string; avatar: string | null };

export async function giftMemberships(videoId: string, gifter: { userId: string; channel: ChatAuthor }, count: number): Promise<{ error: string } | { sent: number }> {
  if (!GIFT_COUNTS.includes(count)) return { error: "Choose 5, 10 or 20 gifts" };
  const { rows } = await run("select v.channel_id, c.name, c.user_id from videos v join channels c on c.id = v.channel_id where v.id = ?", [videoId]);
  const video = rows[0];
  if (!video) return { error: "This live stream isn't available" };
  const channelId = video.channel_id as string;
  if (!(await membershipsOpen(channelId))) return { error: "Gift memberships aren't available on this channel" };
  const level = (await channelLevels(channelId))[0];
  const now = Date.now();
  const { rows: picks } = await run(
    `select u.id, a.id channel_id, a.handle, a.name, a.avatar_id from users u
     join subscriptions s on s.user_id = u.id and s.channel_id = ? left join channels a on a.user_id = u.id
     where u.allow_gifts = 1 and u.id != ? and u.id != ?
       and not exists (select 1 from memberships m where m.user_id = u.id and m.channel_id = ? and ${ACTIVE})
     order by (select max(h.watched_at) from watch_history h join videos hv on hv.id = h.video_id where h.user_id = u.id and hv.channel_id = ?) desc nulls last, random()
     limit ?`,
    [channelId, gifter.userId, video.user_id as string, channelId, now, channelId, count],
  );
  if (!picks.length) return { error: "No one can receive gift memberships right now. Try again later." };
  const channelName = video.name as string;
  await recordPurchase({ userId: gifter.userId, kind: "gift", item: `${picks.length} ${channelName} gift memberships`, amount: picks.length * level.price, channelId, videoId });
  const say = async (author: ChatAuthor, kind: "gift" | "gift_received", text: string, extra: Record<string, unknown>) => {
    const message = { id: newId(), text, createdAt: Date.now(), author, kind: "member" as const, ...extra };
    await run("insert into live_chat (id, video_id, channel_id, text, created_at, kind, amount, gifter) values (?, ?, ?, ?, ?, ?, ?, ?)", [
      message.id,
      videoId,
      author.id,
      text,
      message.createdAt,
      kind,
      kind === "gift" ? picks.length : null,
      kind === "gift_received" ? gifter.channel.name : null,
    ]);
    publish(`live:${videoId}`, "chat", message);
  };
  await say(gifter.channel, "gift", `Sent ${picks.length} ${channelName} gift memberships`, { gift: { count: picks.length } });
  for (const p of picks) {
    await run(
      `insert into memberships (user_id, channel_id, level_id, started_at, renews_at, cancelled_at, gifted_by) values (?, ?, ?, ?, ?, ?, ?)
       on conflict (user_id, channel_id) do update set level_id = excluded.level_id, started_at = excluded.started_at, renews_at = excluded.renews_at,
         cancelled_at = excluded.cancelled_at, gifted_by = excluded.gifted_by`,
      [p.id as string, channelId, level.id, now, addMonths(now, 1), now, gifter.userId],
    );
    await notify({ userId: p.id as string, type: "membership_gift", actorChannelId: gifter.channel.id, videoId });
    if (p.channel_id)
      await say({ id: p.channel_id as string, handle: p.handle as string, name: p.name as string, avatar: mediaUrl(p.avatar_id as string | null) }, "gift_received", `received a gift membership by ${gifter.channel.name}`, { giftedBy: gifter.channel.name });
  }
  return { sent: picks.length };
}

export async function milestoneChat(userId: string, authorChannelId: string, videoId: string): Promise<{ error: string } | { months: number }> {
  const { rows } = await run("select v.channel_id, c.milestones_on from videos v join channels c on c.id = v.channel_id where v.id = ?", [videoId]);
  if (!rows[0]?.milestones_on) return { error: "Member Milestone Chats are off for this channel" };
  const m = await membership(userId, rows[0].channel_id as string);
  if (!m || m.giftedBy) return { error: "Member Milestone Chats are for paying members" };
  if (m.months < 1) return { error: "You can send your first Member Milestone Chat in your second month" };
  const since = addMonths(m.since, m.months);
  const { rows: used } = await run(
    "select 1 from live_chat l join videos v on v.id = l.video_id where l.kind = 'milestone' and l.channel_id = ? and v.channel_id = ? and l.created_at >= ? limit 1",
    [authorChannelId, rows[0].channel_id as string, since],
  );
  if (used.length) return { error: "You've used this month's Member Milestone Chat" };
  return { months: m.months };
}
