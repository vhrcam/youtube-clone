"use server";

import { run } from "../db";
import type { EndScreenElement, InfoCard } from "../endscreenLayout";
import { cleanCards, cleanElements, saveCardsRow, saveEndScreenRow, videoElements } from "../endscreens";
import { handlesIn } from "../handles";
import { mediaUrl } from "../media";
import { PLAYLIST_ORDER } from "../playlists";
import { searchVideos } from "../search";
import { viewer } from "../session";
import { studioVideo } from "../studio";
import { thumbnailUrl } from "../videos";

export type PickVideo = { id: string; title: string; thumbnail: string; duration: number; channel: string };
export type PickPlaylist = { id: string; title: string; count: number; thumbnail: string | null };
export type PickChannel = { id: string; name: string; handle: string; avatar: string | null };

async function mine(id: string) {
  const video = await studioVideo(id);
  if (!video) throw new Error("Video not found");
  return video;
}

export async function saveEndScreen(videoId: string, elements: EndScreenElement[]) {
  const video = await mine(videoId);
  const clean = await cleanElements(elements, Number(video.duration), video.channel_id as string);
  if ("error" in clean) return clean;
  await saveEndScreenRow(videoId, clean);
  return { ok: true as const };
}

export async function saveCards(videoId: string, cards: InfoCard[]) {
  const video = await mine(videoId);
  const clean = await cleanCards(cards, Number(video.duration), video.channel_id as string);
  if ("error" in clean) return clean;
  await saveCardsRow(videoId, clean);
  return { ok: true as const };
}

const toChannel = (r: Record<string, unknown>): PickChannel => ({ id: r.id as string, name: r.name as string, handle: r.handle as string, avatar: mediaUrl(r.avatar_id as string | null) });

export async function editorOptions(videoId: string) {
  const video = await mine(videoId);
  const [videos, playlists, channel, withEndScreens] = await Promise.all([
    run(
      `select v.id, v.title, v.duration, v.updated_at, c.name from videos v join channels c on c.id = v.channel_id
       where v.channel_id = ? and v.id != ? and v.status = 'ready' and v.visibility in ('public', 'unlisted') and v.is_short = 0
       order by v.created_at desc limit 100`,
      [video.channel_id, videoId],
    ),
    run(
      `select p.id, p.title,
         (select count(*) from playlist_items i where i.playlist_id = p.id) count,
         (select v.id from playlist_items i join videos v on v.id = i.video_id where i.playlist_id = p.id order by ${PLAYLIST_ORDER} limit 1) first
       from playlists p join channels c on c.user_id = p.user_id
       where c.id = ? and p.visibility = 'public' and p.kind = 'custom' order by p.updated_at desc`,
      [video.channel_id],
    ),
    run("select id, name, handle, avatar_id from channels where id = ?", [video.channel_id]),
    run(
      `select v.id, v.title, v.duration, v.updated_at, c.name from end_screens e join videos v on v.id = e.video_id join channels c on c.id = v.channel_id
       where v.channel_id = ? and v.id != ? order by e.updated_at desc limit 50`,
      [video.channel_id, videoId],
    ),
  ]);
  const toPick = (r: Record<string, unknown>): PickVideo => ({
    id: r.id as string,
    title: r.title as string,
    thumbnail: thumbnailUrl(r.id as string, r.updated_at, "mqdefault"),
    duration: Number(r.duration),
    channel: r.name as string,
  });
  return {
    videos: videos.rows.map(toPick),
    importable: withEndScreens.rows.map(toPick),
    playlists: playlists.rows.map(
      (r): PickPlaylist => ({ id: r.id as string, title: r.title as string, count: Number(r.count), thumbnail: r.first ? thumbnailUrl(r.first as string, 0, "mqdefault") : null }),
    ),
    channel: toChannel(channel.rows[0]),
  };
}

export async function findVideos(q: string): Promise<PickVideo[]> {
  if (!(await viewer()) || !q.trim()) return [];
  const { videos } = await searchVideos(q.slice(0, 100), null, {}, Date.now());
  return videos.slice(0, 20).map((v) => ({ id: v.id, title: v.title, thumbnail: v.thumbnail.replace("/hq720.jpg", "/mqdefault.jpg"), duration: v.duration, channel: v.channel.name }));
}

export async function findChannels(q: string): Promise<PickChannel[]> {
  if (!(await viewer()) || !q.trim()) return [];
  const [handle, id] = [handlesIn(q)[0], q.match(/\/channel\/([\w-]+)/)?.[1]];
  if (handle || id) {
    const { rows } = await run("select id, name, handle, avatar_id from channels where lower(handle) like ? or id = ? order by length(handle) limit 10", [handle ? `${handle}%` : "", id ?? ""]);
    return rows.map(toChannel);
  }
  const words = q.toLowerCase().slice(0, 100).match(/[\p{L}\p{N}]+/gu) ?? [];
  if (!words.length) return [];
  const { rows } = await run(
    `select id, name, handle, avatar_id from channels where ${words.map(() => "(lower(name) like ? or lower(handle) like ?)").join(" and ")}
     order by subscriber_count desc limit 10`,
    words.flatMap((w) => [`%${w}%`, `%${w}%`]),
  );
  return rows.map(toChannel);
}

export async function importEndScreen(videoId: string, fromId: string) {
  await mine(videoId);
  const from = await mine(fromId);
  const { endScreen, targets } = await videoElements(fromId);
  return { elements: endScreen, targets, duration: Number(from.duration) };
}
