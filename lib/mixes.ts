import "server-only";
import { cookies } from "next/headers";
import { placeholders, run } from "./db";
import { relatedVideos } from "./feed";
import { restrictedFilter } from "./restricted";
import { requestTime } from "./time";
import { CARD_COLUMNS, progressColumn, PUBLIC, toCard, type VideoCard } from "./videos";

type Mix = { kind: "video"; videoId: string } | { kind: "channel"; channelId: string } | { kind: "my" };
export type MixCard = { id: string; title: string; href: string; thumbnail: string };
export type MixList = { id: string; title: string; items: VideoCard[] };

const LENGTH = 50;
const FRESH = 6 * 3_600_000;

export function parseMix(list: string): Mix | null {
  if (list === "RDMM") return { kind: "my" };
  if (/^RDEM[\w-]{22}$/.test(list)) return { kind: "channel", channelId: `UC${list.slice(4)}` };
  if (/^RD[\w-]{11}$/.test(list)) return { kind: "video", videoId: list.slice(2) };
  return null;
}

export const isMix = (list: string) => parseMix(list) != null;
export const channelMixId = (channelId: string) => `RDEM${channelId.slice(2)}`;

async function cards(where: string, args: (string | number)[], viewerId: string | null, tail = "") {
  const { rows } = await run(
    `select ${CARD_COLUMNS}, ${progressColumn(viewerId)} position from videos v join channels c on c.id = v.channel_id
     where ${PUBLIC} and v.is_short = 0 and (v.live is null or v.live = 'ended') and coalesce(v.premiere_at, 0) <= ? and ${await restrictedFilter()} and ${where} ${tail}`,
    [await requestTime(), ...args],
  );
  return rows.map(toCard);
}

async function inOrder(ids: string[], viewerId: string | null) {
  if (!ids.length) return [];
  const found = new Map((await cards(`v.id in (${placeholders(ids.length)})`, ids, viewerId)).map((v) => [v.id, v]));
  return ids.flatMap((id) => found.get(id) ?? []);
}

function interleave(lists: string[][]) {
  const out = new Set<string>();
  for (let i = 0; out.size < LENGTH && lists.some((l) => i < l.length); i++) for (const l of lists) if (l[i] && out.size < LENGTH) out.add(l[i]);
  return [...out];
}

async function recentlyWatched(viewerId: string | null, viewerKey: string | null, limit: number) {
  const { rows } = viewerId
    ? await run(
        `select h.video_id, v.channel_id from watch_history h join videos v on v.id = h.video_id
         where h.user_id = ? and v.is_short = 0 order by h.watched_at desc limit ?`,
        [viewerId, limit],
      )
    : viewerKey
      ? await run(
          `select w.video_id, v.channel_id from video_views w join videos v on v.id = w.video_id
           where w.viewer = ? and v.is_short = 0 group by w.video_id order by max(w.created_at) desc limit ?`,
          [viewerKey, limit],
        )
      : { rows: [] };
  return rows.map((r) => ({ videoId: r.video_id as string, channelId: r.channel_id as string }));
}

async function generate(mix: Mix, viewerId: string | null, viewerKey: string | null) {
  if (mix.kind === "video") {
    const [seed] = await cards("v.id = ?", [mix.videoId], viewerId);
    if (!seed) return null;
    const { items } = await relatedVideos(seed.id, viewerId, { limit: LENGTH });
    return { title: `Mix - ${seed.title}`, ids: interleave([[seed.id], items.map((v) => v.id)]) };
  }
  if (mix.kind === "channel") {
    const own = await cards("v.channel_id = ?", [mix.channelId], viewerId, "order by v.views desc limit 20");
    if (!own.length) return null;
    const { items } = await relatedVideos(own[0].id, viewerId, { filter: "related", limit: LENGTH });
    return { title: `Mix - ${own[0].channel.name}`, ids: interleave([own.map((v) => v.id), items.map((v) => v.id)]) };
  }
  const recent = await recentlyWatched(viewerId, viewerKey, 5);
  if (!recent.length) return null;
  const related = await Promise.all(recent.map((r) => relatedVideos(r.videoId, viewerId, { limit: 20 })));
  return { title: "My Mix", ids: interleave([recent.map((r) => r.videoId), ...related.map((r) => r.items.map((v) => v.id))]) };
}

async function viewerKey(viewerId: string | null) {
  return viewerId ? null : ((await cookies()).get("vk")?.value ?? null);
}

export async function mixVideos(list: string, viewerId: string | null): Promise<MixList | null> {
  const mix = parseMix(list);
  if (!mix || (mix.kind === "my" && !viewerId)) return null;
  const key = await viewerKey(viewerId);
  const owner = viewerId ?? `vk:${key ?? "anon"}`;
  const now = await requestTime();
  const { rows } = await run("select title, videos from mixes where owner = ? and id = ? and created_at > ?", [owner, list, now - FRESH]);
  let saved = rows[0] ? { title: rows[0].title as string, ids: JSON.parse(rows[0].videos as string) as string[] } : null;
  if (!saved) {
    saved = await generate(mix, viewerId, key);
    if (!saved) return null;
    await run("insert or replace into mixes (owner, id, title, videos, created_at) values (?, ?, ?, ?, ?)", [owner, list, saved.title, JSON.stringify(saved.ids), now]);
  }
  const items = await inOrder(saved.ids, viewerId);
  return mix.kind === "video" && items[0]?.id !== mix.videoId ? null : { id: list, title: saved.title, items };
}

export async function mixCard(list: string, viewerId: string | null): Promise<MixCard | null> {
  const mix = await mixVideos(list, viewerId);
  const first = mix?.items[0];
  if (!mix || !first || mix.items.length < 5) return null;
  return { id: mix.id, title: mix.title, href: `/watch?v=${first.id}&list=${mix.id}&start_radio=1`, thumbnail: first.thumbnail };
}

export async function homeMixes(viewerId: string | null) {
  const recent = await recentlyWatched(viewerId, await viewerKey(viewerId), 6);
  const lists = new Set<string>();
  if (viewerId) lists.add("RDMM");
  if (recent[0]) lists.add(channelMixId(recent[0].channelId));
  const other = recent.find((r) => r.channelId !== recent[0].channelId) ?? recent[1];
  if (other) lists.add(`RD${other.videoId}`);
  const found = await Promise.all([...lists].map((id) => mixCard(id, viewerId)));
  return found.filter((m): m is MixCard => m != null);
}
