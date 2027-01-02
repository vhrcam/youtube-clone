import "server-only";
import type { InStatement } from "@libsql/client";
import { COMMENTED, COMMUNITY, commentBlock, isModerator, screenText } from "./community";
import { batch, run } from "./db";
import { advanced, locked } from "./features";
import { handlesIn } from "./handles";
import { newId } from "./ids";
import { mediaUrl } from "./media";
import { memberBadges } from "./memberships";
import { notify } from "./notifications";
import { SPAM_REASON } from "./reportReasons";
import { isRisky } from "./risky";
import type { ChannelRef } from "./session";
import type { CommentMode, Commenters } from "./videoOptions";

export type CommentSort = "top" | "newest";
export type CommentStatus = "published" | "held" | "hidden" | "removed";

export type CommentItem = {
  id: string;
  parentId: string | null;
  text: string;
  author: ChannelRef;
  likes: number;
  replies: number;
  reaction: 1 | -1 | 0;
  pinned: boolean;
  hearted: boolean;
  held: boolean;
  createdAt: number;
  edited: boolean;
  superAmount: number | null;
  links: boolean;
  badge?: { url: string; label: string };
};

export type Reader = { userId: string | null; channelId: string | null };

export type Target = { kind: "video" | "post" | "course"; id: string };

const COLUMN = { video: "video_id", post: "post_id", course: "playlist_id" } as const;
const TABLE = { video: "videos", post: "posts", course: "playlists" } as const;
const column = (t: Target) => COLUMN[t.kind];
const targetOf = (c: Row): Target => {
  const kind = c.post_id ? "post" : c.playlist_id ? "course" : "video";
  return { kind, id: c[COLUMN[kind]] as string };
};
const about = (t: Target) => (t.kind === "post" ? { postId: t.id } : t.kind === "course" ? { playlistId: t.id } : { videoId: t.id });
const bump = (t: Target, delta: number): InStatement => ({
  sql: `update ${TABLE[t.kind]} set comment_count = max(0, comment_count + ?) where id = ?`,
  args: [delta, t.id],
});

type Row = Record<string, unknown>;

const COURSE_MODE: CommentMode = "hold_some";

const holds = (mode: CommentMode, text: string) => mode === "hold_all" || (mode === "hold_some" && isRisky(text)) || (mode === "hold_strict" && isRisky(text, true));

export const commentMode = (mode: unknown, kids: unknown) => (kids ? "off" : mode) as CommentMode;

export const takesComments = (mode: unknown) => mode !== "off" && mode !== "paused";

export async function commentLimit(videoId: string, by: { userId: string; channelId: string | null }) {
  const { rows } = await run("select channel_id, comments_who, comments_wait from videos where id = ?", [videoId]);
  const rule = { who: rows[0]?.comments_who as Commenters, wait: Number(rows[0]?.comments_wait) };
  const block = rows[0] && (await commentBlock(rows[0].channel_id as string, rule, by));
  return block ? { block, wait: rule.wait } : null;
}

const PAGE = 20;
const REPLY_PAGE = 10;

const COLUMNS = `c.id, c.parent_id, c.text, c.likes, c.reply_count, c.status, c.pinned_at, c.hearted_at, c.created_at, c.edited_at, c.super_amount,
  ch.id channel_id, ch.handle, ch.name channel_name, ch.avatar_id, ch.verified,
  (select r.value from comment_reactions r where r.comment_id = c.id and r.user_id = ?) reaction,
  ${advanced("ch")}, exists (select 1 from videos s where s.id = c.video_id and s.is_short) on_short`;

const VISIBLE = `(c.status = 'published' or (c.status in ('held', 'hidden') and c.channel_id = ?))
  and not exists (select 1 from blocked_people b where (b.user_id = ? and b.channel_id = c.channel_id) or (b.user_id = ch.user_id and b.channel_id = ?))`;
const shownTo = (reader: Reader) => [reader.channelId, reader.userId, reader.channelId];

function toItem(r: Row): CommentItem {
  return {
    id: r.id as string,
    parentId: (r.parent_id as string | null) ?? null,
    text: r.text as string,
    author: {
      id: r.channel_id as string,
      handle: r.handle as string,
      name: r.channel_name as string,
      avatar: mediaUrl(r.avatar_id as string | null),
      verified: Boolean(r.verified),
    },
    likes: Number(r.likes),
    replies: Number(r.reply_count),
    reaction: Number(r.reaction ?? 0) as CommentItem["reaction"],
    pinned: r.pinned_at != null,
    hearted: r.hearted_at != null,
    held: r.status === "held" || r.status === "hidden",
    createdAt: Number(r.created_at),
    edited: r.edited_at != null,
    superAmount: r.super_amount == null ? null : Number(r.super_amount),
    links: Boolean(r.advanced) && !r.on_short,
  };
}

async function withBadges<T extends CommentItem>(items: T[]): Promise<T[]> {
  if (!items.length) return items;
  const { rows } = await run(
    `select ${COMMUNITY} owner from comments c ${COMMENTED} where c.id = ?`,
    [items[0].id],
  );
  const owner = rows[0]?.owner as string | undefined;
  if (!owner) return items;
  const badges = await memberBadges(owner, items.map((c) => c.author.id));
  return items.map((c) => {
    const b = badges[c.author.id];
    return b ? { ...c, badge: { url: b.url, label: b.label } } : c;
  });
}

const page = async (rows: Row[], size: number, start: number) => ({
  items: await withBadges(rows.slice(0, size).map(toItem)),
  next: rows.length > size ? String(start + size) : null,
});

export async function threadComments(target: Target, reader: Reader, { sort = "top", cursor = null }: { sort?: CommentSort; cursor?: string | null } = {}) {
  const start = Math.max(0, Number(cursor) || 0);
  const order = sort === "newest" ? "c.created_at desc" : "c.likes + c.reply_count * 2 desc, c.created_at desc";
  const { rows } = await run(
    `select ${COLUMNS} from comments c join channels ch on ch.id = c.channel_id
     where c.${column(target)} = ? and c.parent_id is null and ${VISIBLE}
     order by c.pinned_at is not null desc, ${order} limit ? offset ?`,
    [reader.userId, target.id, ...shownTo(reader), PAGE + 1, start],
  );
  return page(rows, PAGE, start);
}

export async function commentReplies(commentId: string, reader: Reader, cursor: string | null = null) {
  const start = Math.max(0, Number(cursor) || 0);
  const { rows } = await run(
    `select ${COLUMNS} from comments c join channels ch on ch.id = c.channel_id
     where c.parent_id = ? and ${VISIBLE} order by c.created_at limit ? offset ?`,
    [reader.userId, commentId, ...shownTo(reader), REPLY_PAGE + 1, start],
  );
  return page(rows, REPLY_PAGE, start);
}

export async function commentPath(target: Target, linked: string, reader: Reader) {
  const path: CommentItem[] = [];
  let id: string | null = linked.split(".").pop() ?? "";
  while (id && path.length < 3) {
    const { rows } = await run(
      `select ${COLUMNS} from comments c join channels ch on ch.id = c.channel_id where c.id = ? and c.${column(target)} = ? and ${VISIBLE}`,
      [reader.userId, id, target.id, ...shownTo(reader)],
    );
    if (!rows[0]) return [];
    const item = toItem(rows[0]);
    path.unshift(item);
    id = item.parentId;
  }
  return id ? [] : withBadges(path);
}

async function getComment(id: string, reader: Reader) {
  const { rows } = await run(`select ${COLUMNS} from comments c join channels ch on ch.id = c.channel_id where c.id = ?`, [reader.userId, id]);
  return rows[0] ? ((await withBadges([toItem(rows[0])]))[0] ?? null) : null;
}

async function context(commentId: string) {
  const { rows } = await run(
    `select c.id, c.video_id, c.post_id, c.playlist_id, c.parent_id, c.status, c.spam, c.channel_id, a.user_id author_user, o.id target_channel,
       coalesce(v.comments, p.comments, '${COURSE_MODE}') mode, v.made_for_kids,
       (select gp.parent_id from comments gp where gp.id = c.parent_id) grandparent
     from comments c join channels a on a.id = c.channel_id ${COMMENTED}
       join channels o on o.id = ${COMMUNITY}
     where c.id = ?`,
    [commentId],
  );
  return rows[0] ?? null;
}

const wroteIt = (c: Row, by: Reader) => c.channel_id === by.channelId || c.author_user === by.userId;

async function notifyMentions(text: string, actor: string, target: Target, commentId: string, skip: unknown) {
  const handles = handlesIn(text);
  if (!handles.length) return;
  const { rows } = await run(`select user_id from channels where handle in (${handles.map(() => "?").join(", ")})`, handles);
  for (const r of rows) {
    if (r.user_id !== skip) await notify({ userId: r.user_id as string, type: "comment_mention", actorChannelId: actor, ...about(target), commentId });
  }
}

const OPEN = {
  video: "select v.comments, v.made_for_kids, v.channel_id, o.user_id owner from videos v join channels o on o.id = v.channel_id where v.id = ? and v.status = 'ready'",
  post: `select p.comments, coalesce(p.community_id, p.channel_id) channel_id, o.user_id owner from posts p join channels o on o.id = p.channel_id
    where p.id = ? and p.scheduled_at is null and p.status = 'published'`,
  course: `select '${COURSE_MODE}' comments, o.id channel_id, o.user_id owner from playlists l join channels o on o.user_id = l.user_id
    where l.id = ? and l.format = 'course' and l.visibility != 'private'`,
};

export async function addComment(author: ChannelRef, viewerId: string, target: Target, raw: string, parentId: string | null = null, amount: number | null = null) {
  let text = raw.trim().slice(0, 10000);
  if (!text && !amount) return null;
  const { rows } = await run(OPEN[target.kind], [target.id]);
  const video = rows[0];
  const mode = commentMode(video?.comments, video?.made_for_kids);
  if (!video || !takesComments(mode)) return null;
  if (target.kind === "video" && !amount && (await commentLimit(target.id, { userId: viewerId, channelId: author.id }))) return null;
  let repliedTo: unknown = null;
  if (parentId) {
    const parent = await context(parentId);
    if (!parent || parent[column(target)] !== target.id || parent.status === "removed") return null;
    repliedTo = parent.author_user;
    if (parent.grandparent) {
      const { rows: handle } = await run("select handle from channels where id = ?", [parent.channel_id]);
      const mention = `@${handle[0]?.handle}`;
      if (!text.startsWith(mention)) text = `${mention} ${text}`;
      parentId = parent.parent_id as string;
    }
  }
  const status = await screenText(video.channel_id as string, author.id, text, () => holds(mode, text));
  const held = status !== "published";
  const id = newId();
  const statements: InStatement[] = [
    {
      sql: `insert into comments (id, ${column(target)}, parent_id, channel_id, text, status, super_amount, created_at) values (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [id, target.id, parentId, author.id, text, status, amount, Date.now()],
    },
  ];
  if (!held) {
    statements.push(bump(target, 1));
    if (parentId) statements.push({ sql: "update comments set reply_count = reply_count + 1 where id = ?", args: [parentId] });
  }
  await batch(statements);
  if (!held) {
    if (parentId) await notify({ userId: repliedTo as string, type: "comment_reply", actorChannelId: author.id, ...about(target), commentId: id });
    else await notify({ userId: video.owner as string, type: "video_comment", actorChannelId: author.id, ...about(target), commentId: id });
    await notifyMentions(text, author.id, target, id, parentId ? repliedTo : null);
  }
  return getComment(id, { userId: viewerId, channelId: author.id });
}

export async function editComment(by: Reader, commentId: string, raw: string) {
  const text = raw.trim().slice(0, 10000);
  const c = await context(commentId);
  if (!text || !c || !wroteIt(c, by) || c.status === "removed") return null;
  const owner = c.target_channel as string;
  const mode = commentMode(c.mode, c.made_for_kids);
  if (c.status === "published" && (await screenText(owner, c.channel_id as string, text, () => holds(mode, text))) === "held") await setCommentStatus(owner, commentId, "held");
  await run("update comments set text = ?, edited_at = ? where id = ?", [text, Date.now(), commentId]);
  return text;
}

export async function deleteComment(by: Reader, commentId: string) {
  const c = await context(commentId);
  if (!c || (!wroteIt(c, by) && !(await isModerator(c.target_channel as string, by.channelId)))) return false;
  const { rows } = await run(
    `with recursive t(id, status) as (select id, status from comments where id = ?
       union all select c.id, c.status from comments c join t on c.parent_id = t.id)
     select count(*) n from t where status = 'published'`,
    [commentId],
  );
  const statements: InStatement[] = [
    { sql: "delete from comments where id = ?", args: [commentId] },
    bump(targetOf(c), -Number(rows[0].n)),
  ];
  if (c.parent_id && c.status === "published") statements.push({ sql: "update comments set reply_count = max(0, reply_count - 1) where id = ?", args: [c.parent_id as string] });
  await batch(statements);
  return true;
}

export async function reactToComment(userId: string, commentId: string, value: 1 | -1 | 0) {
  const { rows } = await run(
    "select c.status, (select r.value from comment_reactions r where r.comment_id = c.id and r.user_id = ?) value from comments c where c.id = ?",
    [userId, commentId],
  );
  if (!rows[0] || rows[0].status === "removed") return;
  const old = Number(rows[0].value ?? 0);
  if (old === value) return;
  await batch([
    value
      ? {
          sql: `insert into comment_reactions (comment_id, user_id, value, created_at) values (?, ?, ?, ?)
                on conflict (comment_id, user_id) do update set value = excluded.value, created_at = excluded.created_at`,
          args: [commentId, userId, value, Date.now()],
        }
      : { sql: "delete from comment_reactions where comment_id = ? and user_id = ?", args: [commentId, userId] },
    { sql: "update comments set likes = max(0, likes + ?) where id = ?", args: [(value === 1 ? 1 : 0) - (old === 1 ? 1 : 0), commentId] },
  ]);
}

export async function heartComment(channelId: string, commentId: string, on: boolean) {
  const c = await context(commentId);
  if (!c || c.target_channel !== channelId) return false;
  await run("update comments set hearted_at = ? where id = ?", [on ? Date.now() : null, commentId]);
  if (on) await notify({ userId: c.author_user as string, type: "comment_heart", actorChannelId: channelId, ...about(targetOf(c)), commentId });
  return true;
}

export async function pinComment(channelId: string, commentId: string, on: boolean): Promise<{ error?: string }> {
  const c = await context(commentId);
  if (!c || c.target_channel !== channelId || c.parent_id || c.status !== "published") return { error: "This comment can't be pinned" };
  const lock = on ? await locked(channelId, "pins") : null;
  if (lock) return lock;
  await batch([
    { sql: `update comments set pinned_at = null where ${column(targetOf(c))} = ? and pinned_at is not null`, args: [targetOf(c).id] },
    ...(on ? [{ sql: "update comments set pinned_at = ? where id = ?", args: [Date.now(), commentId] }] : []),
  ]);
  if (on) await notify({ userId: c.author_user as string, type: "comment_pin", actorChannelId: channelId, ...about(targetOf(c)), commentId });
  return {};
}

export async function setCommentStatus(channelId: string, commentId: string, status: CommentStatus) {
  const c = await context(commentId);
  if (!c || c.target_channel !== channelId || c.status === status) return false;
  const delta = status === "published" ? 1 : c.status === "published" ? -1 : 0;
  const statements: InStatement[] = [
    { sql: "update comments set status = ?1, pinned_at = iif(?1 = 'published', pinned_at, null), spam = iif(?1 = 'published' and spam = 1, 0, spam) where id = ?2", args: [status, commentId] },
  ];
  if (delta) {
    statements.push(bump(targetOf(c), delta));
    if (c.parent_id) statements.push({ sql: "update comments set reply_count = max(0, reply_count + ?) where id = ?", args: [delta, c.parent_id as string] });
  }
  await batch(statements);
  return true;
}

const SPAM_REPORTS = 3;

export async function holdSpam(commentId: string, reporter: string | null) {
  const c = await context(commentId);
  if (!c || c.status !== "published" || c.spam != null) return;
  const owner = c.target_channel as string;
  const { rows } = await run("select count(distinct user_id) n from reports where comment_id = ? and reason like ?", [commentId, `${SPAM_REASON}%`]);
  if (Number(rows[0].n) < SPAM_REPORTS && !(await isModerator(owner, reporter))) return;
  if ((await screenText(owner, c.channel_id as string, "", () => true)) !== "held") return;
  await setCommentStatus(owner, commentId, "held");
  await run("update comments set spam = 1 where id = ?", [commentId]);
}

export async function replyAsCreator(channel: ChannelRef, userId: string, commentId: string, text: string) {
  const c = await context(commentId);
  return c?.target_channel === channel.id ? addComment(channel, userId, targetOf(c), text, commentId) : null;
}
