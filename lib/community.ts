import "server-only";
import { batch, placeholders, run } from "./db";
import { mediaUrl } from "./media";
import { membership } from "./memberships";
import { isRisky } from "./risky";
import type { ChatHold, Commenters, PostHold } from "./videoOptions";

export type Person = { id: string; handle: string; name: string; avatar: string | null };
export type Role = "manager" | "moderator" | "approved" | "hidden";
export type Community = {
  blockedWords: string[];
  blockLinks: boolean;
  managers: Person[];
  moderators: Person[];
  approved: Person[];
  hidden: Person[];
  chat: ChatHold;
  posts: { on: boolean; hold: PostHold; wait: number };
};
export type Screened = "published" | "held" | "hidden";

const ROLES: [Role, "managers" | "moderators" | "approved" | "hidden"][] = [
  ["manager", "managers"],
  ["moderator", "moderators"],
  ["approved", "approved"],
  ["hidden", "hidden"],
];

export async function communityFor(channelId: string): Promise<Community> {
  const [channel, people] = await Promise.all([
    run("select blocked_words, block_links, chat_hold, community_on, community_hold, community_wait from channels where id = ?", [channelId]),
    run(
      `select p.role, c.id, c.handle, c.name, c.avatar_id from channel_people p join channels c on c.id = p.person_id
       where p.channel_id = ? order by p.created_at`,
      [channelId],
    ),
  ]);
  const r = channel.rows[0];
  const list = (role: Role) =>
    people.rows.filter((p) => p.role === role).map((p) => ({ id: p.id as string, handle: p.handle as string, name: p.name as string, avatar: mediaUrl(p.avatar_id as string | null) }));
  return {
    blockedWords: r?.blocked_words ? (JSON.parse(r.blocked_words as string) as string[]) : [],
    blockLinks: Boolean(r?.block_links),
    managers: list("manager"),
    moderators: list("moderator"),
    approved: list("approved"),
    hidden: list("hidden"),
    chat: (r?.chat_hold as ChatHold | undefined) ?? "basic",
    posts: { on: Boolean(r?.community_on), hold: (r?.community_hold as PostHold | undefined) ?? "basic", wait: Number(r?.community_wait ?? 0) },
  };
}

export const COMMUNITY = "coalesce(v.channel_id, p.community_id, p.channel_id)";
export const notHidden = (community: string, person: string) => `not exists (select 1 from channel_people cp where cp.channel_id = ${community} and cp.person_id = ${person} and cp.role = 'hidden')`;

const COMMENT_TARGETS = `select c.id, c.parent_id, c.video_id, c.post_id from comments c
  left join videos v on v.id = c.video_id left join posts p on p.id = c.post_id`;

async function syncHidden(channelId: string, personId: string, hide: boolean) {
  if (!hide && (await run("select 1 from channels where id = ? and hidden_at is not null", [personId])).rows.length) return;
  const { rows } = await run(`${COMMENT_TARGETS} where c.channel_id = ? and c.status = ? and ${COMMUNITY} = ?`, [
    personId,
    hide ? "published" : "hidden",
    channelId,
  ]);
  await flip(rows, hide ? "hidden" : "published");
  await run("update posts set status = ? where community_id = ? and channel_id = ? and status = ?", [hide ? "hidden" : "published", channelId, personId, hide ? "published" : "hidden"]);
}

export async function syncOwnComments(channelId: string, hide: boolean) {
  const { rows } = await run(
    `${COMMENT_TARGETS} where c.channel_id = ? and c.status = ? and ${COMMUNITY} != ?
     and ${notHidden(COMMUNITY, "c.channel_id")}`,
    [channelId, hide ? "published" : "hidden", channelId],
  );
  await flip(rows, hide ? "hidden" : "published");
}

async function flip(rows: Record<string, unknown>[], to: "published" | "hidden") {
  if (!rows.length) return;
  const delta = to === "hidden" ? -1 : 1;
  const videos = new Map<string, number>();
  const posts = new Map<string, number>();
  const parents = new Map<string, number>();
  const tally = (m: Map<string, number>, id: unknown) => m.set(id as string, (m.get(id as string) ?? 0) + delta);
  for (const r of rows) {
    tally(r.post_id ? posts : videos, r.post_id ?? r.video_id);
    if (r.parent_id) tally(parents, r.parent_id);
  }
  const ids = rows.map((r) => r.id as string);
  await batch([
    { sql: `update comments set status = ?, pinned_at = case when ? = 'published' then pinned_at end where id in (${placeholders(ids.length)})`, args: [to, to, ...ids] },
    ...[...videos].map(([id, n]) => ({ sql: "update videos set comment_count = max(0, comment_count + ?) where id = ?", args: [n, id] })),
    ...[...posts].map(([id, n]) => ({ sql: "update posts set comment_count = max(0, comment_count + ?) where id = ?", args: [n, id] })),
    ...[...parents].map(([id, n]) => ({ sql: "update comments set reply_count = max(0, reply_count + ?) where id = ?", args: [n, id] })),
  ]);
}

export async function saveCommunity(channelId: string, c: Community) {
  const words = [...new Set(c.blockedWords.map((w) => w.trim().toLowerCase()).filter(Boolean))].slice(0, 500);
  const wanted = ROLES.flatMap(([role, key]) => c[key].filter((p) => p.id !== channelId).map((p) => ({ role, id: p.id })));
  const ids = [...new Set(wanted.map((w) => w.id))];
  const known = new Set(ids.length ? (await run(`select id from channels where id in (${placeholders(ids.length)})`, ids)).rows.map((r) => r.id as string) : []);
  const before = new Set((await run("select person_id from channel_people where channel_id = ? and role = 'hidden'", [channelId])).rows.map((r) => r.person_id as string));
  const after = new Set(wanted.filter((w) => w.role === "hidden" && known.has(w.id)).map((w) => w.id));
  const now = Date.now();
  await batch([
    {
      sql: "update channels set blocked_words = ?, block_links = ?, chat_hold = ?, community_on = ?, community_hold = ?, community_wait = ? where id = ?",
      args: [JSON.stringify(words), c.blockLinks ? 1 : 0, c.chat, c.posts.on ? 1 : 0, c.posts.hold, c.posts.wait, channelId],
    },
    { sql: "delete from channel_people where channel_id = ?", args: [channelId] },
    ...wanted.filter((w) => known.has(w.id)).map((w) => ({ sql: "insert or ignore into channel_people (channel_id, person_id, role, created_at) values (?, ?, ?, ?)", args: [channelId, w.id, w.role, now] })),
  ]);
  for (const id of after) if (!before.has(id)) await syncHidden(channelId, id, true);
  for (const id of before) if (!after.has(id)) await syncHidden(channelId, id, false);
}

export async function setPerson(channelId: string, personId: string, role: Role, on: boolean) {
  if (personId === channelId) return;
  if (on) {
    if (role !== "approved") await run("delete from channel_people where channel_id = ? and person_id = ?", [channelId, personId]);
    await run("insert or ignore into channel_people (channel_id, person_id, role, created_at) values (?, ?, ?, ?)", [channelId, personId, role, Date.now()]);
  } else await run("delete from channel_people where channel_id = ? and person_id = ? and role = ?", [channelId, personId, role]);
  if (role === "hidden") await syncHidden(channelId, personId, on);
}

export async function isModerator(channelId: string, personId: string | null | undefined) {
  if (!personId) return false;
  if (personId === channelId) return true;
  const { rows } = await run("select 1 from channel_people where channel_id = ? and person_id = ? and role in ('manager', 'moderator')", [channelId, personId]);
  return rows.length > 0;
}

type Asking = { userId: string; channelId: string | null };

async function waited(channelId: string, by: Asking, wait: number): Promise<"subscribe" | "wait" | null> {
  const { rows } = await run("select created_at from subscriptions where user_id = ? and channel_id = ?", [by.userId, channelId]);
  if (!rows.length) return "subscribe";
  return Date.now() - Number(rows[0].created_at) < wait ? "wait" : null;
}

export async function commentBlock(channelId: string, rule: { who: Commenters; wait: number }, by: Asking): Promise<"subscribe" | "wait" | "join" | null> {
  if (rule.who === "anyone" || (await isModerator(channelId, by.channelId)) || (await membership(by.userId, channelId))) return null;
  return rule.who === "members" ? "join" : waited(channelId, by, rule.wait);
}

export async function postBlock(channelId: string, by: Asking): Promise<"off" | "subscribe" | "wait" | null> {
  const { rows } = await run("select community_on, community_wait from channels where id = ?", [channelId]);
  if (!rows[0]?.community_on) return "off";
  return (await isModerator(channelId, by.channelId)) ? null : waited(channelId, by, Number(rows[0].community_wait));
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function screenComment(channelId: string, authorChannelId: string, text: string): Promise<Screened> {
  if (authorChannelId === channelId) return "published";
  const [{ rows: roles }, { rows }, { rows: author }] = await Promise.all([
    run("select role from channel_people where channel_id = ? and person_id = ?", [channelId, authorChannelId]),
    run("select blocked_words, block_links from channels where id = ?", [channelId]),
    run("select hidden_at from channels where id = ?", [authorChannelId]),
  ]);
  const has = (role: Role) => roles.some((r) => r.role === role);
  if (has("hidden") || author[0]?.hidden_at) return "hidden";
  if (has("manager") || has("moderator") || has("approved")) return "published";
  const words = rows[0]?.blocked_words ? (JSON.parse(rows[0].blocked_words as string) as string[]) : [];
  if (words.some((w) => new RegExp(`(^|[^\\p{L}\\p{N}])${escape(w)}($|[^\\p{L}\\p{N}])`, "iu").test(text))) return "held";
  if (rows[0]?.block_links && /https?:\/\/|www\.|\b[\w-]+\.(com|net|org|io|co|tv|gg|me|ly)\b|(^|\s)#[\p{L}\p{N}_]+/iu.test(text)) return "held";
  return "published";
}

async function screen(channelId: string, authorChannelId: string, text: string, holds: (rules: Record<string, unknown>) => boolean): Promise<Screened> {
  const screened = await screenComment(channelId, authorChannelId, text);
  if (screened !== "published" || channelId === authorChannelId) return screened;
  const { rows } = await run(
    "select community_hold, chat_hold, exists (select 1 from channel_people where channel_id = channels.id and person_id = ? and role in ('manager', 'moderator', 'approved')) trusted from channels where id = ?",
    [authorChannelId, channelId],
  );
  return rows[0] && !rows[0].trusted && holds(rows[0]) ? "held" : "published";
}

export const screenPost = (channelId: string, authorChannelId: string, text: string) =>
  screen(channelId, authorChannelId, text, (r) => r.community_hold === "all" || (r.community_hold === "basic" && isRisky(text)));

export const screenChat = (channelId: string, authorChannelId: string, text: string) =>
  screen(channelId, authorChannelId, text, (r) => r.chat_hold !== "none" && isRisky(text, r.chat_hold === "strict"));
