import "server-only";
import { run } from "./db";

export type DataSummary = {
  historyPaused: boolean;
  searchPaused: boolean;
  history: number;
  searches: number;
  subscriptions: number;
  playlists: number;
  likes: number;
  comments: number;
  videos: number;
  posts: number;
  chat: number;
};

export async function dataSummary(userId: string, channelId: string | null): Promise<DataSummary> {
  const ch = channelId ?? "";
  const { rows } = await run(
    `select history_paused, search_history_paused,
       (select count(*) from watch_history where user_id = u.id) history,
       (select count(*) from search_history where user_id = u.id) searches,
       (select count(*) from subscriptions where user_id = u.id) subscriptions,
       (select count(*) from playlists where user_id = u.id and kind = 'custom') playlists,
       (select count(*) from video_reactions where user_id = u.id and value = 1) likes,
       (select count(*) from comments where channel_id = ?) comments,
       (select count(*) from videos where channel_id = ?) videos,
       (select count(*) from posts where channel_id = ?) posts,
       (select count(*) from live_chat where channel_id = ?) chat
     from users u where u.id = ?`,
    [ch, ch, ch, ch, userId],
  );
  const r = rows[0];
  const n = (k: string) => Number(r?.[k] ?? 0);
  return {
    historyPaused: Boolean(r?.history_paused),
    searchPaused: Boolean(r?.search_history_paused),
    history: n("history"),
    searches: n("searches"),
    subscriptions: n("subscriptions"),
    playlists: n("playlists"),
    likes: n("likes"),
    comments: n("comments"),
    videos: n("videos"),
    posts: n("posts"),
    chat: n("chat"),
  };
}

const iso = (ms: unknown) => (ms == null ? null : new Date(Number(ms)).toISOString());
const url = (id: unknown) => `/watch?v=${id}`;

export async function takeout(userId: string) {
  const user = (await run("select u.first_name, u.last_name, coalesce(login.email, u.email) email, u.birthday, u.gender, u.created_at from users u left join users login on login.id = u.brand_of where u.id = ?", [userId])).rows[0];
  const channel = (await run("select id, handle, name, description, links, country, created_at from channels where user_id = ?", [userId])).rows[0];
  const ch = (channel?.id as string | undefined) ?? "";
  const [subs, lists, items, likes, comments, history, searches, uploads, posts, chat] = await Promise.all([
    run("select c.name, c.handle, s.created_at from subscriptions s join channels c on c.id = s.channel_id where s.user_id = ? order by s.created_at", [userId]),
    run("select id, title, description, visibility, kind, created_at from playlists where user_id = ? order by created_at", [userId]),
    run(
      `select i.playlist_id, v.id, v.title, i.added_at from playlist_items i join playlists p on p.id = i.playlist_id join videos v on v.id = i.video_id
       where p.user_id = ? order by i.playlist_id, i.position`,
      [userId],
    ),
    run("select v.id, v.title, r.created_at from video_reactions r join videos v on v.id = r.video_id where r.user_id = ? and r.value = 1 order by r.created_at", [userId]),
    run("select id, video_id, post_id, playlist_id, parent_id, text, created_at, edited_at from comments where channel_id = ? order by created_at", [ch]),
    run("select v.id, v.title, h.watched_at from watch_history h join videos v on v.id = h.video_id where h.user_id = ? order by h.watched_at desc", [userId]),
    run("select query, searched_at from search_history where user_id = ? order by searched_at desc", [userId]),
    run("select id, title, description, visibility, duration, published_at, created_at from videos where channel_id = ? order by created_at", [ch]),
    run("select id, text, created_at from posts where channel_id = ? order by created_at", [ch]),
    run("select video_id, text, created_at from live_chat where channel_id = ? order by created_at", [ch]),
  ]);
  return {
    exportedAt: new Date().toISOString(),
    account: user && {
      name: `${user.first_name} ${user.last_name}`.trim(),
      email: user.email,
      birthday: user.birthday,
      gender: user.gender,
      created: iso(user.created_at),
    },
    channel: channel && {
      id: channel.id,
      handle: `@${channel.handle}`,
      name: channel.name,
      description: channel.description,
      links: JSON.parse(channel.links as string),
      country: channel.country,
      created: iso(channel.created_at),
    },
    subscriptions: subs.rows.map((r) => ({ channel: r.name, handle: `@${r.handle}`, subscribed: iso(r.created_at) })),
    playlists: lists.rows.map((p) => ({
      title: p.kind === "watch_later" ? "Watch later" : p.kind === "liked" ? "Liked videos" : p.title,
      description: p.description,
      visibility: p.visibility,
      created: iso(p.created_at),
      videos: items.rows.filter((i) => i.playlist_id === p.id).map((i) => ({ title: i.title, url: url(i.id), added: iso(i.added_at) })),
    })),
    likedVideos: likes.rows.map((r) => ({ title: r.title, url: url(r.id), liked: iso(r.created_at) })),
    comments: comments.rows.map((r) => ({
      text: r.text,
      on: r.post_id ? `/post/${r.post_id}` : r.playlist_id ? `/playlist?list=${r.playlist_id}` : url(r.video_id),
      reply: r.parent_id != null,
      posted: iso(r.created_at),
      edited: iso(r.edited_at),
    })),
    watchHistory: history.rows.map((r) => ({ title: r.title, url: url(r.id), watched: iso(r.watched_at) })),
    searchHistory: searches.rows.map((r) => ({ query: r.query, searched: iso(r.searched_at) })),
    videos: uploads.rows.map((r) => ({
      title: r.title,
      url: url(r.id),
      description: r.description,
      visibility: r.visibility,
      duration: Number(r.duration),
      published: iso(r.published_at),
      uploaded: iso(r.created_at),
    })),
    posts: posts.rows.map((r) => ({ text: r.text, url: `/post/${r.id}`, posted: iso(r.created_at) })),
    liveChat: chat.rows.map((r) => ({ text: r.text, stream: url(r.video_id), sent: iso(r.created_at) })),
  };
}
