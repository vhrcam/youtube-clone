import "server-only";
import { newId } from "./ids";
import { placeholders, run } from "./db";
import {
  AREA,
  elementShape,
  elementSize,
  END_MAX,
  END_MIN,
  MAX_CARDS,
  MAX_ELEMENTS,
  MIN_DURATION,
  TEXT_MAX,
  type CardKind,
  type ElementKind,
  type EndScreenElement,
  type InfoCard,
  type Target,
} from "./endscreenLayout";
import { formatDuration } from "./format";
import { mediaUrl } from "./media";
import { PLAYLIST_ORDER } from "./playlists";
import { restrictedFilter } from "./restricted";
import { CARD_COLUMNS, progressColumn, PUBLIC, thumbnailUrl, toCard, type VideoCard } from "./videos";

export type ShownPlaylist = { id: string; title: string; count: number; thumbnail: string | null; firstVideo: string };
export type ShownChannel = { id: string; handle: string; name: string; description: string; avatar: string | null; subscribers: number };
export type ShownElement = EndScreenElement & { width: number; height: number; video?: VideoCard; playlist?: ShownPlaylist; channel?: ShownChannel };
export type ShownCard = InfoCard & { video?: VideoCard; playlist?: ShownPlaylist; channel?: ShownChannel };

const clamp = (n: unknown, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(Number(n)) ? Number(n) : lo));
const text = (s: unknown) => String(s ?? "").trim().slice(0, TEXT_MAX);

export async function getEndScreen(videoId: string): Promise<EndScreenElement[]> {
  const { rows } = await run("select elements from end_screens where video_id = ?", [videoId]);
  return rows[0] ? (JSON.parse(rows[0].elements as string) as EndScreenElement[]) : [];
}

export async function getCards(videoId: string): Promise<InfoCard[]> {
  const { rows } = await run("select cards from info_cards where video_id = ?", [videoId]);
  return rows[0] ? (JSON.parse(rows[0].cards as string) as InfoCard[]) : [];
}

async function watchable(videoId: string) {
  const { rows } = await run("select 1 from videos where id = ? and status = 'ready' and visibility in ('public', 'unlisted') and is_short = 0", [videoId]);
  return rows.length > 0;
}

async function publicPlaylist(id: string) {
  const { rows } = await run("select 1 from playlists where id = ? and visibility = 'public' and kind = 'custom'", [id]);
  return rows.length > 0;
}

async function channelExists(id: string) {
  const { rows } = await run("select 1 from channels where id = ?", [id]);
  return rows.length > 0;
}

export async function cleanElements(list: unknown, duration: number, ownChannelId: string): Promise<EndScreenElement[] | { error: string }> {
  if (!Array.isArray(list)) return { error: "Something went wrong" };
  if (list.length && duration < MIN_DURATION) return { error: "End screens need a video that's at least 25 seconds long" };
  if (list.length > MAX_ELEMENTS) return { error: `You can add up to ${MAX_ELEMENTS} elements` };
  const out: EndScreenElement[] = [];
  for (const raw of list as Record<string, unknown>[]) {
    const kind = raw.kind as ElementKind;
    if (!["video", "playlist", "subscribe", "channel"].includes(kind)) return { error: "Something went wrong" };
    const shape = elementShape(kind);
    const { width, height } = elementSize(kind, clamp(raw.width ?? shape.normal, shape.min, shape.max));
    const start = clamp(raw.start, duration - END_MAX, duration - END_MIN);
    const end = clamp(raw.end ?? duration, start + END_MIN, duration);
    const el: EndScreenElement = {
      id: typeof raw.id === "string" && /^[\w-]{4,40}$/.test(raw.id) ? raw.id : newId(),
      kind,
      left: clamp(raw.left, AREA.left, AREA.right - width),
      top: clamp(raw.top, AREA.top, AREA.bottom - height),
      width,
      start,
    };
    if (end < duration - 0.05) el.end = end;
    if (kind === "video") {
      el.pick = raw.pick === "recent" || raw.pick === "specific" ? raw.pick : "best";
      if (el.pick === "specific") {
        if (typeof raw.target !== "string" || !(await watchable(raw.target))) return { error: "Choose a video for each video element" };
        el.target = raw.target;
      }
    }
    if (kind === "playlist") {
      if (typeof raw.target !== "string" || !(await publicPlaylist(raw.target))) return { error: "Choose a public playlist for each playlist element" };
      el.target = raw.target;
    }
    if (kind === "channel") {
      if (typeof raw.target !== "string" || raw.target === ownChannelId || !(await channelExists(raw.target))) return { error: "Choose a channel for each channel element" };
      el.message = text(raw.message);
      if (!el.message) return { error: "Add a custom message to each channel element" };
      el.target = raw.target;
    }
    out.push(el);
  }
  if (out.filter((e) => e.kind === "subscribe").length > 1) return { error: "You can only add one subscribe element" };
  if (out.length && !out.some((e) => e.kind === "video" || e.kind === "playlist")) return { error: "Add at least one video or playlist element" };
  return out;
}

export async function cleanCards(list: unknown, duration: number, ownChannelId: string): Promise<InfoCard[] | { error: string }> {
  if (!Array.isArray(list)) return { error: "Something went wrong" };
  if (list.length > MAX_CARDS) return { error: `You can add up to ${MAX_CARDS} cards` };
  const out: InfoCard[] = [];
  for (const raw of list as Record<string, unknown>[]) {
    const kind = raw.kind as CardKind;
    const target = typeof raw.target === "string" ? raw.target : "";
    if (kind === "video" && !(await watchable(target))) return { error: "Choose a video for each video card" };
    if (kind === "playlist" && !(await publicPlaylist(target))) return { error: "Choose a public playlist for each playlist card" };
    if (kind === "channel" && (target === ownChannelId || !(await channelExists(target)))) return { error: "Choose a channel for each channel card" };
    if (!["video", "playlist", "channel"].includes(kind)) return { error: "Something went wrong" };
    const card: InfoCard = {
      id: typeof raw.id === "string" && /^[\w-]{4,40}$/.test(raw.id) ? raw.id : newId(),
      kind,
      target,
      at: Math.round(clamp(raw.at, 0, Math.max(0, duration - 1)) * 100) / 100,
    };
    const teaser = text(raw.teaser);
    if (teaser) card.teaser = teaser;
    const message = text(raw.message);
    if (message) card.message = message;
    else if (kind === "channel") return { error: "Add a custom message to each channel card" };
    out.push(card);
  }
  return out.sort((a, b) => a.at - b.at);
}

export async function saveEndScreenRow(videoId: string, elements: EndScreenElement[]) {
  if (!elements.length) return run("delete from end_screens where video_id = ?", [videoId]);
  return run("insert or replace into end_screens (video_id, elements, updated_at) values (?, ?, ?)", [videoId, JSON.stringify(elements), Date.now()]);
}

export async function saveCardsRow(videoId: string, cards: InfoCard[]) {
  if (!cards.length) return run("delete from info_cards where video_id = ?", [videoId]);
  return run("insert or replace into info_cards (video_id, cards, updated_at) values (?, ?, ?)", [videoId, JSON.stringify(cards), Date.now()]);
}

async function videoById(ids: string[], viewerId: string | null) {
  if (!ids.length) return new Map<string, VideoCard>();
  const { rows } = await run(
    `select ${CARD_COLUMNS}, ${progressColumn(viewerId)} position from videos v join channels c on c.id = v.channel_id
     where v.id in (${placeholders(ids.length)}) and v.status = 'ready' and v.visibility in ('public', 'unlisted') and ${await restrictedFilter(false)}`,
    ids,
  );
  return new Map(rows.map((r) => [r.id as string, toCard(r)]));
}

async function channelPick(channelId: string, exclude: string, viewerId: string | null, pick: "recent" | "best") {
  const order = pick === "recent" ? "v.published_at desc" : "coalesce((select h.position * 1.0 / nullif(v.duration, 0) from watch_history h where h.user_id = ? and h.video_id = v.id), 0) >= 0.9, v.views desc";
  const { rows } = await run(
    `select ${CARD_COLUMNS}, ${progressColumn(viewerId)} position from videos v join channels c on c.id = v.channel_id
     where v.channel_id = ? and v.id != ? and ${PUBLIC} and v.is_short = 0 and (v.live is null or v.live = 'ended') and ${await restrictedFilter()}
     order by ${order} limit 1`,
    pick === "recent" ? [channelId, exclude] : [channelId, exclude, viewerId ?? ""],
  );
  return rows[0] ? toCard(rows[0]) : undefined;
}

async function playlistsById(ids: string[]) {
  if (!ids.length) return new Map<string, ShownPlaylist>();
  const { rows } = await run(
    `select p.id, p.title,
       (select count(*) from playlist_items i join videos v on v.id = i.video_id where i.playlist_id = p.id and ${PUBLIC}) count,
       (select v.id from playlist_items i join videos v on v.id = i.video_id where i.playlist_id = p.id and ${PUBLIC} order by ${PLAYLIST_ORDER} limit 1) first,
       (select v.updated_at from playlist_items i join videos v on v.id = i.video_id where i.playlist_id = p.id and ${PUBLIC} order by ${PLAYLIST_ORDER} limit 1) first_version
     from playlists p where p.id in (${placeholders(ids.length)}) and p.visibility = 'public' and p.user_id not in (select user_id from channels where hidden_at is not null)`,
    ids,
  );
  return new Map(
    rows
      .filter((r) => r.first)
      .map((r) => [
        r.id as string,
        { id: r.id as string, title: r.title as string, count: Number(r.count), firstVideo: r.first as string, thumbnail: thumbnailUrl(r.first as string, r.first_version) },
      ]),
  );
}

async function channelsById(ids: string[]) {
  if (!ids.length) return new Map<string, ShownChannel>();
  const { rows } = await run(`select id, handle, name, description, avatar_id, subscriber_count from channels where id in (${placeholders(ids.length)})`, ids);
  return new Map(
    rows.map((r) => [
      r.id as string,
      { id: r.id as string, handle: r.handle as string, name: r.name as string, description: r.description as string, avatar: mediaUrl(r.avatar_id as string | null), subscribers: Number(r.subscriber_count) },
    ]),
  );
}

export async function endScreenFor(videoId: string, viewerId: string | null): Promise<ShownElement[]> {
  const elements = await getEndScreen(videoId);
  if (!elements.length) return [];
  const { rows } = await run("select channel_id from videos where id = ?", [videoId]);
  const own = rows[0]?.channel_id as string;
  const [videos, playlists, channels] = await Promise.all([
    videoById(elements.filter((e) => e.kind === "video" && e.pick === "specific").map((e) => e.target!), viewerId),
    playlistsById(elements.filter((e) => e.kind === "playlist").map((e) => e.target!)),
    channelsById([own, ...elements.filter((e) => e.kind === "channel").map((e) => e.target!)]),
  ]);
  const shown: ShownElement[] = [];
  for (const e of elements) {
    const base = { ...e, ...elementSize(e.kind, e.width) };
    if (e.kind === "video") {
      const video = e.pick === "specific" ? videos.get(e.target!) : await channelPick(own, videoId, viewerId, e.pick ?? "best");
      if (video) shown.push({ ...base, video });
    } else if (e.kind === "playlist") {
      const playlist = playlists.get(e.target!);
      if (playlist) shown.push({ ...base, playlist });
    } else {
      const channel = channels.get(e.kind === "subscribe" ? own : e.target!);
      if (channel) shown.push({ ...base, channel });
    }
  }
  return shown;
}

function toTarget({ video, playlist, channel }: Pick<ShownCard, "video" | "playlist" | "channel">): Target {
  if (video) return { title: video.title, image: thumbnailUrl(video.id, 0, "mqdefault"), note: formatDuration(video.duration) };
  if (playlist) return { title: playlist.title, image: playlist.thumbnail, note: String(playlist.count) };
  return { title: channel!.name, image: channel!.avatar, note: `@${channel!.handle}` };
}

export async function videoElements(videoId: string) {
  const [endScreen, cards, ...shown] = await Promise.all([getEndScreen(videoId), getCards(videoId), endScreenFor(videoId, null), cardsFor(videoId, null)]);
  const targets = shown.flat().filter((s) => s.target || s.kind === "subscribe").map((s) => [s.target ?? "own", toTarget(s)] as const);
  return { endScreen, cards, targets: Object.fromEntries(targets) };
}

export async function cardsFor(videoId: string, viewerId: string | null): Promise<ShownCard[]> {
  const cards = await getCards(videoId);
  if (!cards.length) return [];
  const [videos, playlists, channels] = await Promise.all([
    videoById(cards.filter((c) => c.kind === "video").map((c) => c.target), viewerId),
    playlistsById(cards.filter((c) => c.kind === "playlist").map((c) => c.target)),
    channelsById(cards.filter((c) => c.kind === "channel").map((c) => c.target)),
  ]);
  return cards.flatMap((c): ShownCard[] => {
    if (c.kind === "video") return videos.has(c.target) ? [{ ...c, video: videos.get(c.target) }] : [];
    if (c.kind === "playlist") return playlists.has(c.target) ? [{ ...c, playlist: playlists.get(c.target) }] : [];
    return channels.has(c.target) ? [{ ...c, channel: channels.get(c.target) }] : [];
  });
}
