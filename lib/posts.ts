import "server-only";
import { channelsOf } from "./access";
import { placeholders, run } from "./db";
import { mediaUrl } from "./media";
import { notify } from "./notifications";
import { getPlaylist } from "./playlists";
import type { ChannelRef } from "./session";
import { videoCards, type VideoCard } from "./videos";

export type PollState = { options: { text: string; votes: number; image: string | null }[]; total: number; mine: number | null; quiz?: { answer: number | null; explanation: string | null } };
export type StoredPoll = { options: string[]; images?: string[]; base?: number[]; answer?: number; explanation?: string };

export type Post = {
  id: string;
  text: string;
  cover: string | null;
  images: string[];
  video: VideoCard | null;
  playlist: { id: string; title: string; count: number; thumbnail: string | null; owner: string } | null;
  poll: PollState | null;
  likes: number;
  dislikes: number;
  reaction: 1 | -1 | 0;
  commentCount: number;
  comments: "on" | "off";
  createdAt: number;
  scheduledAt: number | null;
  edited: boolean;
  channel: ChannelRef;
  membersOnly: boolean;
  locked: boolean;
};

type Row = Record<string, unknown>;

const COLUMNS = `p.*, c.handle, c.name channel_name, c.avatar_id channel_avatar, c.verified, c.hidden_at`;
const PUBLISHED = "p.scheduled_at is null";

async function playlistOf(id: string, viewerId: string | null): Promise<Post["playlist"]> {
  const list = await getPlaylist(id, viewerId);
  return list && { id: list.id, title: list.title, count: list.count, thumbnail: list.thumbnail, owner: list.owner.name };
}

async function hydrate(rows: Row[], viewerId: string | null): Promise<Post[]> {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id as string);
  const marks = ids.map(() => "?").join(", ");
  const own = await channelsOf(viewerId);
  const gated = [...new Set(rows.filter((r) => r.members_only).map((r) => r.channel_id as string))].filter((c) => !own.has(c));
  const [votes, mine, reactions, videos, playlists, joined] = await Promise.all([
    run(`select post_id, option, count(*) n from poll_votes where post_id in (${marks}) group by post_id, option`, ids),
    viewerId ? run(`select post_id, option from poll_votes where user_id = ? and post_id in (${marks})`, [viewerId, ...ids]) : null,
    viewerId ? run(`select post_id, value from post_reactions where user_id = ? and post_id in (${marks})`, [viewerId, ...ids]) : null,
    videoCards(rows.flatMap((r) => (r.video_id ? [r.video_id as string] : [])), viewerId),
    Promise.all(rows.map((r) => (r.playlist_id ? playlistOf(r.playlist_id as string, viewerId) : null))),
    viewerId && gated.length
      ? run(`select channel_id from memberships where user_id = ? and channel_id in (${placeholders(gated.length)}) and (cancelled_at is null or renews_at > strftime('%s', 'now') * 1000)`, [viewerId, ...gated])
      : null,
  ]);
  const memberOf = new Set(joined?.rows.map((r) => r.channel_id as string));
  return rows.map((r, row) => {
    const id = r.id as string;
    const membersOnly = Boolean(r.members_only);
    const locked = membersOnly && !own.has(r.channel_id as string) && !memberOf.has(r.channel_id as string);
    let poll: PollState | null = null;
    if (r.poll) {
      const stored = JSON.parse(r.poll as string) as StoredPoll;
      const options = stored.options.map((text, i) => ({
        text,
        image: mediaUrl(stored.images?.[i]),
        votes: (stored.base?.[i] ?? 0) + Number(votes.rows.find((v) => v.post_id === id && Number(v.option) === i)?.n ?? 0),
      }));
      const vote = mine?.rows.find((v) => v.post_id === id);
      poll = { options, total: options.reduce((sum, o) => sum + o.votes, 0), mine: vote ? Number(vote.option) : null };
      if (stored.answer != null) {
        const reveal = Boolean(vote) || own.has(r.channel_id as string);
        poll.quiz = { answer: reveal ? stored.answer : null, explanation: reveal ? stored.explanation || null : null };
      }
    }
    const reaction = Number(reactions?.rows.find((x) => x.post_id === id)?.value ?? 0) as Post["reaction"];
    const image = mediaUrl(r.image_id as string | null);
    const video = videos.find((v) => v.id === r.video_id) ?? null;
    const images = r.images ? (JSON.parse(r.images as string) as string[]).map((x) => `/media/${x}`) : image && !poll ? [image] : [];
    return {
      id,
      text: locked ? "" : (r.text as string),
      cover: locked ? null : (image ?? video?.thumbnail ?? playlists[row]?.thumbnail ?? null),
      images: locked ? [] : images,
      video: locked ? null : video,
      playlist: locked ? null : playlists[row],
      poll: locked ? null : poll,
      likes: Number(r.likes),
      dislikes: Number(r.dislikes),
      reaction,
      commentCount: Number(r.comment_count),
      comments: r.comments as Post["comments"],
      createdAt: Number(r.created_at),
      scheduledAt: r.scheduled_at == null ? null : Number(r.scheduled_at),
      edited: r.edited_at != null,
      channel: { id: r.channel_id as string, handle: r.handle as string, name: r.channel_name as string, avatar: mediaUrl(r.channel_avatar as string | null), verified: Boolean(r.verified) },
      membersOnly,
      locked,
    };
  });
}

const VIEWS = {
  published: `${PUBLISHED} order by p.created_at desc`,
  scheduled: "p.scheduled_at is not null order by p.scheduled_at",
  all: "1 order by coalesce(p.scheduled_at, p.created_at) desc",
};

export async function channelPosts(
  channelId: string,
  viewerId: string | null,
  { cursor = null, limit = 10, view = "published" }: { cursor?: string | null; limit?: number; view?: keyof typeof VIEWS } = {},
) {
  const start = Math.max(0, Number(cursor) || 0);
  const { rows } = await run(`select ${COLUMNS} from posts p join channels c on c.id = p.channel_id where p.channel_id = ? and ${VIEWS[view]} limit ? offset ?`, [channelId, limit + 1, start]);
  return { items: await hydrate(rows.slice(0, limit), viewerId), next: rows.length > limit ? String(start + limit) : null };
}

export async function getPost(id: string, viewerId: string | null) {
  const { rows } = await run(`select ${COLUMNS} from posts p join channels c on c.id = p.channel_id where p.id = ?`, [id]);
  const r = rows[0];
  if (!r || ((r.hidden_at || r.scheduled_at) && !(await channelsOf(viewerId)).has(r.channel_id as string))) return null;
  return (await hydrate(rows, viewerId))[0];
}

export async function subscriptionPosts(userId: string, limit = 6) {
  const { rows } = await run(
    `select ${COLUMNS} from subscriptions s join posts p on p.channel_id = s.channel_id join channels c on c.id = p.channel_id
     where s.user_id = ? and c.hidden_at is null and ${PUBLISHED}
       and (p.members_only = 0 or exists (select 1 from memberships m where m.user_id = s.user_id and m.channel_id = p.channel_id and (m.cancelled_at is null or m.renews_at > strftime('%s', 'now') * 1000)))
     order by p.created_at desc limit ?`,
    [userId, limit],
  );
  return hydrate(rows, userId);
}

export async function categoryPosts(categories: string[], viewerId: string | null, limit = 6) {
  if (!categories.length) return [];
  const { rows } = await run(
    `select ${COLUMNS} from posts p join channels c on c.id = p.channel_id
     where c.hidden_at is null and ${PUBLISHED} and p.members_only = 0 and p.channel_id in (select channel_id from videos where category in (${categories.map(() => "?").join(", ")}) and visibility = 'public' and status = 'ready')
     order by p.created_at desc limit ?`,
    [...categories, limit],
  );
  return hydrate(rows, viewerId);
}

export async function postCount(channelId: string) {
  const { rows } = await run(`select count(*) n from posts p where p.channel_id = ? and ${PUBLISHED}`, [channelId]);
  return Number(rows[0]?.n ?? 0);
}

export async function announcePost(postId: string) {
  const { rows } = await run("select channel_id, text, members_only from posts where id = ?", [postId]);
  const post = rows[0];
  if (!post) return;
  const channelId = post.channel_id as string;
  const handles = [...new Set([...(post.text as string).matchAll(/(?<![\w/])@([\w.-]{3,30})/g)].map((m) => m[1].toLowerCase()))].slice(0, 10);
  const [members, subscribers, mentioned] = await Promise.all([
    post.members_only ? run("select user_id from memberships where channel_id = ? and (cancelled_at is null or renews_at > ?)", [channelId, Date.now()]) : null,
    post.members_only ? null : run("select user_id from subscriptions where channel_id = ? and notify != 'none'", [channelId]),
    handles.length ? run(`select user_id from channels where handle in (${placeholders(handles.length)})`, handles) : null,
  ]);
  const audience = new Set((members ?? subscribers)?.rows.map((r) => r.user_id as string));
  const named = new Set(mentioned?.rows.map((r) => r.user_id as string).filter((id) => !members || audience.has(id)));
  for (const userId of new Set([...named, ...audience])) await notify({ userId, type: named.has(userId) ? "post_mention" : "post", actorChannelId: channelId, postId });
}

export async function publishPosts() {
  const { rows } = await run("update posts set created_at = scheduled_at, scheduled_at = null where scheduled_at <= ? returning id", [Date.now()]);
  for (const r of rows) await announcePost(r.id as string);
}
