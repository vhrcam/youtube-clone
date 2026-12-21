import "server-only";
import { placeholders, run } from "./db";
import { mediaUrl } from "./media";
import type { ChannelRef } from "./session";
import { videoCards, type VideoCard } from "./videos";

export type PollState = { options: { text: string; votes: number }[]; total: number; mine: number | null; quiz?: { answer: number | null; explanation: string | null } };

export type Post = {
  id: string;
  text: string;
  image: string | null;
  video: VideoCard | null;
  poll: PollState | null;
  likes: number;
  dislikes: number;
  reaction: 1 | -1 | 0;
  commentCount: number;
  createdAt: number;
  edited: boolean;
  channel: ChannelRef;
  ownerId: string;
  membersOnly: boolean;
  locked: boolean;
};

type Row = Record<string, unknown>;

const COLUMNS = `p.*, c.handle, c.name channel_name, c.avatar_id channel_avatar, c.verified, c.user_id owner_id`;

async function hydrate(rows: Row[], viewerId: string | null): Promise<Post[]> {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id as string);
  const marks = ids.map(() => "?").join(", ");
  const gated = [...new Set(rows.filter((r) => r.members_only && r.owner_id !== viewerId).map((r) => r.channel_id as string))];
  const [votes, mine, reactions, videos, joined] = await Promise.all([
    run(`select post_id, option, count(*) n from poll_votes where post_id in (${marks}) group by post_id, option`, ids),
    viewerId ? run(`select post_id, option from poll_votes where user_id = ? and post_id in (${marks})`, [viewerId, ...ids]) : null,
    viewerId ? run(`select post_id, value from post_reactions where user_id = ? and post_id in (${marks})`, [viewerId, ...ids]) : null,
    videoCards(rows.flatMap((r) => (r.video_id ? [r.video_id as string] : [])), viewerId),
    viewerId && gated.length
      ? run(`select channel_id from memberships where user_id = ? and channel_id in (${placeholders(gated.length)}) and (cancelled_at is null or renews_at > strftime('%s', 'now') * 1000)`, [viewerId, ...gated])
      : null,
  ]);
  const memberOf = new Set(joined?.rows.map((r) => r.channel_id as string));
  return rows.map((r) => {
    const id = r.id as string;
    const membersOnly = Boolean(r.members_only);
    const locked = membersOnly && r.owner_id !== viewerId && !memberOf.has(r.channel_id as string);
    let poll: PollState | null = null;
    if (r.poll) {
      const stored = JSON.parse(r.poll as string) as { options: string[]; base?: number[]; answer?: number; explanation?: string };
      const options = stored.options.map((text, i) => ({
        text,
        votes: (stored.base?.[i] ?? 0) + Number(votes.rows.find((v) => v.post_id === id && Number(v.option) === i)?.n ?? 0),
      }));
      const vote = mine?.rows.find((v) => v.post_id === id);
      poll = { options, total: options.reduce((sum, o) => sum + o.votes, 0), mine: vote ? Number(vote.option) : null };
      if (stored.answer != null) {
        const reveal = Boolean(vote) || (viewerId != null && r.owner_id === viewerId);
        poll.quiz = { answer: reveal ? stored.answer : null, explanation: reveal ? stored.explanation || null : null };
      }
    }
    const reaction = Number(reactions?.rows.find((x) => x.post_id === id)?.value ?? 0) as Post["reaction"];
    return {
      id,
      text: locked ? "" : (r.text as string),
      image: locked ? null : mediaUrl(r.image_id as string | null),
      video: !locked && r.video_id ? (videos.find((v) => v.id === r.video_id) ?? null) : null,
      poll: locked ? null : poll,
      likes: Number(r.likes),
      dislikes: Number(r.dislikes),
      reaction,
      commentCount: Number(r.comment_count),
      createdAt: Number(r.created_at),
      edited: r.edited_at != null,
      channel: { id: r.channel_id as string, handle: r.handle as string, name: r.channel_name as string, avatar: mediaUrl(r.channel_avatar as string | null), verified: Boolean(r.verified) },
      ownerId: r.owner_id as string,
      membersOnly,
      locked,
    };
  });
}

export async function channelPosts(channelId: string, viewerId: string | null, { cursor = null, limit = 10 }: { cursor?: string | null; limit?: number } = {}) {
  const start = Math.max(0, Number(cursor) || 0);
  const { rows } = await run(
    `select ${COLUMNS} from posts p join channels c on c.id = p.channel_id where p.channel_id = ? order by p.created_at desc limit ? offset ?`,
    [channelId, limit + 1, start],
  );
  return { items: await hydrate(rows.slice(0, limit), viewerId), next: rows.length > limit ? String(start + limit) : null };
}

export async function getPost(id: string, viewerId: string | null) {
  const { rows } = await run(`select ${COLUMNS} from posts p join channels c on c.id = p.channel_id where p.id = ? and (c.hidden_at is null or c.user_id = ?)`, [id, viewerId]);
  return (await hydrate(rows, viewerId))[0] ?? null;
}

export async function subscriptionPosts(userId: string, limit = 6) {
  const { rows } = await run(
    `select ${COLUMNS} from subscriptions s join posts p on p.channel_id = s.channel_id join channels c on c.id = p.channel_id
     where s.user_id = ? and c.hidden_at is null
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
     where c.hidden_at is null and p.members_only = 0 and p.channel_id in (select channel_id from videos where category in (${categories.map(() => "?").join(", ")}) and visibility = 'public' and status = 'ready')
     order by p.created_at desc limit ?`,
    [...categories, limit],
  );
  return hydrate(rows, viewerId);
}

export async function postCount(channelId: string) {
  const { rows } = await run("select count(*) n from posts where channel_id = ?", [channelId]);
  return Number(rows[0]?.n ?? 0);
}
