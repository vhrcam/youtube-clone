import "server-only";
import { batch, placeholders, run } from "./db";
import { mediaUrl } from "./media";

export type Person = { id: string; handle: string; name: string; avatar: string | null };
export type Role = "moderator" | "approved" | "hidden";
export type Community = { blockedWords: string[]; blockLinks: boolean; moderators: Person[]; approved: Person[]; hidden: Person[] };
export type Screened = "published" | "held" | "hidden";

const ROLES: [Role, keyof Community][] = [
  ["moderator", "moderators"],
  ["approved", "approved"],
  ["hidden", "hidden"],
];

export async function communityFor(channelId: string): Promise<Community> {
  const [channel, people] = await Promise.all([
    run("select blocked_words, block_links from channels where id = ?", [channelId]),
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
    moderators: list("moderator"),
    approved: list("approved"),
    hidden: list("hidden"),
  };
}

export async function saveCommunity(channelId: string, c: Community) {
  const words = [...new Set(c.blockedWords.map((w) => w.trim().toLowerCase()).filter(Boolean))].slice(0, 500);
  const wanted = ROLES.flatMap(([role, key]) => (c[key] as Person[]).filter((p) => p.id !== channelId).map((p) => ({ role, id: p.id })));
  const ids = [...new Set(wanted.map((w) => w.id))];
  const known = new Set(ids.length ? (await run(`select id from channels where id in (${placeholders(ids.length)})`, ids)).rows.map((r) => r.id as string) : []);
  const now = Date.now();
  await batch([
    { sql: "update channels set blocked_words = ?, block_links = ? where id = ?", args: [JSON.stringify(words), c.blockLinks ? 1 : 0, channelId] },
    { sql: "delete from channel_people where channel_id = ?", args: [channelId] },
    ...wanted.filter((w) => known.has(w.id)).map((w) => ({ sql: "insert or ignore into channel_people (channel_id, person_id, role, created_at) values (?, ?, ?, ?)", args: [channelId, w.id, w.role, now] })),
  ]);
}

export async function setPerson(channelId: string, personId: string, role: Role, on: boolean) {
  if (personId === channelId) return;
  if (on) await run("insert or ignore into channel_people (channel_id, person_id, role, created_at) values (?, ?, ?, ?)", [channelId, personId, role, Date.now()]);
  else await run("delete from channel_people where channel_id = ? and person_id = ? and role = ?", [channelId, personId, role]);
}

export async function isModerator(channelId: string, personId: string | null | undefined) {
  if (!personId) return false;
  if (personId === channelId) return true;
  const { rows } = await run("select 1 from channel_people where channel_id = ? and person_id = ? and role = 'moderator'", [channelId, personId]);
  return rows.length > 0;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function screenComment(channelId: string, authorChannelId: string, text: string): Promise<Screened> {
  if (authorChannelId === channelId) return "published";
  const [{ rows: roles }, { rows }] = await Promise.all([
    run("select role from channel_people where channel_id = ? and person_id = ?", [channelId, authorChannelId]),
    run("select blocked_words, block_links from channels where id = ?", [channelId]),
  ]);
  const has = (role: Role) => roles.some((r) => r.role === role);
  if (has("hidden")) return "hidden";
  if (has("moderator") || has("approved")) return "published";
  const words = rows[0]?.blocked_words ? (JSON.parse(rows[0].blocked_words as string) as string[]) : [];
  if (words.some((w) => new RegExp(`(^|[^\\p{L}\\p{N}])${escape(w)}($|[^\\p{L}\\p{N}])`, "iu").test(text))) return "held";
  if (rows[0]?.block_links && /https?:\/\/|www\.|\b[\w-]+\.(com|net|org|io|co|tv|gg|me|ly)\b|(^|\s)#[\p{L}\p{N}_]+/iu.test(text)) return "held";
  return "published";
}
