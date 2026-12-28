import "server-only";
import { rm } from "node:fs/promises";
import path from "node:path";
import { COMMUNITY, syncOwnComments } from "./community";
import { batch, placeholders, run } from "./db";
import { UPLOADS, videoDir } from "./media";

export type Removal = { videos: number; playlists: number; posts: number; comments: number; messages: number };

const count = async (sql: string, args: string[]) => Number((await run(sql, args)).rows[0].n);
const column = async (sql: string, args: string[]) => (await run(sql, args)).rows.map((r) => r[0]).filter(Boolean) as string[];

export async function removalSummary(channelId: string, userId: string): Promise<Removal> {
  const [videos, playlists, posts, comments, messages] = await Promise.all([
    count("select count(*) n from videos where channel_id = ?", [channelId]),
    count("select count(*) n from playlists where user_id = ? and kind = 'custom'", [userId]),
    count("select count(*) n from posts where channel_id = ?", [channelId]),
    count("select count(*) n from comments where channel_id = ? and status != 'removed'", [channelId]),
    count("select count(*) n from live_chat where channel_id = ?", [channelId]),
  ]);
  return { videos, playlists, posts, comments, messages };
}

export async function hideChannel(channelId: string) {
  await batch([
    { sql: "update channels set hidden_at = ? where id = ? and hidden_at is null", args: [Date.now(), channelId] },
    { sql: "update videos set visibility = 'private', scheduled_at = null where channel_id = ?", args: [channelId] },
  ]);
  await syncOwnComments(channelId, true);
}

export async function restoreChannel(channelId: string) {
  await run("update channels set hidden_at = null where id = ?", [channelId]);
  await syncOwnComments(channelId, false);
}

export async function deleteChannel(channelId: string, userId: string) {
  const posts = "?1 in (channel_id, community_id)";
  const media = `select avatar_id from channels where id = ?1 union select banner_id from channels where id = ?1 union select watermark_id from channels where id = ?1
    union select thumbnail_id from videos where channel_id = ?1 union select image_id from posts where ${posts}
    union select value from posts, json_each(posts.images) where ${posts} union select value from posts, json_each(posts.poll, '$.images') where ${posts} union select image_id from products where channel_id = ?1`;
  const [videos, mediaIds, { rows: doomed }] = await Promise.all([
    column("select id from videos where channel_id = ?", [channelId]),
    column(media, [channelId]),
    run(
      `select c.id, c.parent_id, c.video_id, c.post_id, c.status from comments c
       left join videos v on v.id = c.video_id left join posts p on p.id = c.post_id
       where ${COMMUNITY} != ? and (c.channel_id = ? or c.parent_id in (select id from comments where channel_id = ?))`,
      [channelId, channelId, channelId],
    ),
  ]);
  const files = mediaIds.length ? await column(`select path from media where id in (${placeholders(mediaIds.length)})`, mediaIds) : [];
  const gone = new Set(doomed.map((c) => c.id as string));
  const targets = new Map<string, { table: string; n: number }>();
  const parents = new Map<string, number>();
  for (const c of doomed) {
    if (c.status !== "published") continue;
    const key = c.post_id ? `posts ${c.post_id}` : `videos ${c.video_id}`;
    targets.set(key, { table: c.post_id ? "posts" : "videos", n: (targets.get(key)?.n ?? 0) + 1 });
    if (c.parent_id && !gone.has(c.parent_id as string)) parents.set(c.parent_id as string, (parents.get(c.parent_id as string) ?? 0) + 1);
  }
  await batch([
    ...[...targets].map(([key, t]) => ({ sql: `update ${t.table} set comment_count = max(0, comment_count - ?) where id = ?`, args: [t.n, key.slice(t.table.length + 1)] })),
    ...[...parents].map(([id, n]) => ({ sql: "update comments set reply_count = max(0, reply_count - ?) where id = ?", args: [n, id] })),
    ...(videos.length ? [{ sql: `delete from videos_fts where id in (${placeholders(videos.length)})`, args: videos }] : []),
    { sql: "delete from comments where channel_id = ?", args: [channelId] },
    { sql: "delete from playlists where user_id = ? and kind = 'custom'", args: [userId] },
    { sql: "delete from watch_history where user_id = ?", args: [userId] },
    { sql: "delete from search_history where user_id = ?", args: [userId] },
    { sql: "delete from channels where id = ?", args: [channelId] },
    ...(mediaIds.length ? [{ sql: `delete from media where id in (${placeholders(mediaIds.length)})`, args: mediaIds }] : []),
  ]);
  await Promise.all([...videos.map((id) => rm(videoDir(id), { recursive: true, force: true })), ...files.map((f) => rm(path.join(UPLOADS, f), { force: true }))]);
}
