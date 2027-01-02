import "server-only";
import { channelsOf, sharedWith } from "./access";
import { testTitle } from "./abTests";
import { videoAds } from "./adBreaks";
import { adState, adTimes } from "./adTypes";
import { type Chapter, parseChapters } from "./chapters";
import { placeholders, run } from "./db";
import { advanced } from "./features";
import { videoId } from "./ids";
import { languageName, pickLanguage } from "./languages";
import { viewerCount } from "./live";
import { mediaUrl } from "./media";
import { canWatchMembersOnly } from "./memberships";
import type { ChannelRef } from "./session";
import { type Latency, streamSettings } from "./streamTypes";
import { localizeChannels, preferredLanguages } from "./translations";
import { type CommentMode, readDefaults, type Remix } from "./videoOptions";

export type Storyboard = { url: string; cols: number; rows: number; width: number; height: number; interval: number; count: number };

export type VideoCard = {
  id: string;
  title: string;
  duration: number;
  isShort: boolean;
  thumbnail: string;
  views: number;
  publishedAt: number;
  channel: ChannelRef;
  collaborators?: ChannelRef[];
  progress: number | null;
  live?: "live" | "ended" | null;
  watching?: number;
  premiereAt?: number | null;
  liveAt?: number | null;
  reminded?: boolean;
  membersOnly?: boolean;
  membersFirst?: boolean;
  paid?: boolean;
  kids?: boolean;
};

export type AudioTrack = { lang: string; name: string; original: boolean; auto: boolean };

export type VideoDetail = VideoCard & {
  language: string | null;
  audioTracks: AudioTrack[];
  audioLang: string | null;
  music: { id: string; title: string; artist: string | null }[];
  description: string;
  blockedFor: string | null;
  links: boolean;
  chapters: Chapter[];
  likes: number;
  dislikes: number;
  commentCount: number;
  commentsMode: CommentMode;
  showLikes: boolean;
  visibility: "public" | "unlisted" | "private";
  status: "uploading" | "processing" | "ready" | "failed" | "waiting";
  width: number;
  height: number;
  qualities: number[];
  hls: string;
  storyboard: Storyboard | null;
  captions: { lang: string; label: string; url: string; auto: boolean }[];
  category: string;
  tags: string[];
  madeForKids: boolean;
  location: string | null;
  remix: Remix;
  clips: boolean;
  ageRestricted: boolean;
  ownerId: string;
  liveStartedAt: number | null;
  liveEndedAt: number | null;
  dvr: boolean;
  latency: Latency;
  replay: boolean;
  waiting: boolean;
  watermark: { src: string; mode: "end" | "custom" | "entire"; start: number } | null;
  membersOnly: boolean;
  locked: boolean;
  paidPromotion: boolean;
  altered: boolean;
  embeddable: boolean;
  commentsSort: "top" | "newest";
  monetized: boolean;
  adBreaks: number[];
};

type Row = Record<string, unknown>;

export function videoFiles(r: Row) {
  const version = r.edited_at == null ? "" : `?v=${Number(r.edited_at).toString(36)}`;
  const sheets = r.storyboard ? (JSON.parse(r.storyboard as string) as Omit<Storyboard, "url">) : null;
  return { version, hls: `/stream/${r.id}/master.m3u8${version}`, storyboard: sheets && { ...sheets, url: `/stream/${r.id}/sb/{n}.jpg${version}` } };
}

export const COLLABS = `(select json_group_array(json_array(k.id, k.handle, k.name, k.avatar_id, k.verified) order by x.accepted_at)
    from video_collaborators x join channels k on k.id = x.channel_id
    where x.video_id = v.id and x.accepted_at is not null and k.hidden_at is null) collabs`;

const PAID = "exists (select 1 from movies m where m.video_id = v.id and (m.rent is not null or m.buy is not null)) paid";

export const CARD_COLUMNS = `v.id, v.title, v.duration, v.is_short, v.updated_at, v.views, v.published_at, v.created_at, v.live, v.premiere_at, v.live_scheduled_at, v.visibility, v.public_at, v.made_for_kids,
  ${PAID},
  c.id channel_id, c.handle, c.name channel_name, c.avatar_id, c.verified, ${COLLABS}`;

export const progressColumn = (viewerId: string | null | undefined) =>
  viewerId && /^[0-9a-f-]{36}$/.test(viewerId)
    ? `(select 1 from premiere_reminders pr where pr.user_id = '${viewerId}' and pr.video_id = v.id) reminder,
       (select h.position from watch_history h where h.user_id = '${viewerId}' and h.video_id = v.id)`
    : "null reminder, null";

const OPEN_CLAIM = "from content_claims k join channels o on o.id = k.channel_id where k.video_id = v.id and k.status != 'released'";
export const BLOCKS = "(k.policy = 'block' or (v.is_short = 1 and v.duration > 60))";
export const CLAIMED = `exists (select 1 ${OPEN_CLAIM})`;
export const BLOCKED_FOR = `(select o.name ${OPEN_CLAIM} and ${BLOCKS} limit 1)`;
export const PUBLIC = `v.visibility = 'public' and v.status = 'ready' and v.published_at <= unixepoch('subsec') * 1000 and v.channel_id not in (select id from channels where hidden_at is not null) and ${BLOCKED_FOR} is null`;
export const LISTED = PUBLIC.replace("v.visibility = 'public'", "v.visibility in ('public', 'members')");

export const thumbnailUrl = (id: string, version: unknown, size: "hq720" | "mqdefault" = "hq720") => `/vi/${id}/${size}.jpg?v=${version}`;

export function toCollaborators(json: unknown): ChannelRef[] {
  if (!json || json === "[]") return [];
  const list = JSON.parse(json as string) as [string, string, string, string | null, number][];
  return list.map(([id, handle, name, avatar, verified]) => ({ id, handle, name, avatar: mediaUrl(avatar), verified: Boolean(verified) }));
}

export function toCard(r: Row): VideoCard {
  const duration = Number(r.duration);
  const collaborators = toCollaborators(r.collabs);
  const position = r.position == null ? null : Number(r.position);
  return {
    id: r.id as string,
    title: r.title as string,
    duration,
    isShort: Boolean(r.is_short),
    thumbnail: thumbnailUrl(r.id as string, r.updated_at),
    views: Number(r.views),
    publishedAt: Number(r.published_at ?? r.created_at),
    channel: {
      id: r.channel_id as string,
      handle: r.handle as string,
      name: r.channel_name as string,
      avatar: mediaUrl(r.avatar_id as string | null),
      verified: Boolean(r.verified),
    },
    ...(collaborators.length ? { collaborators } : {}),
    progress: position == null || !duration ? null : Math.min(1, position / duration),
    live: r.live === "live" || r.live === "ended" ? r.live : null,
    watching: r.live === "live" || r.live === "upcoming" || r.premiere_at != null ? viewerCount(r.id as string) : 0,
    premiereAt: r.premiere_at == null ? null : Number(r.premiere_at),
    liveAt: r.live === "upcoming" && r.live_scheduled_at != null ? Number(r.live_scheduled_at) : null,
    reminded: r.reminder != null,
    ...(r.visibility === "members" ? { membersOnly: true, membersFirst: r.public_at != null } : {}),
    ...(r.paid ? { paid: true } : {}),
    ...(r.made_for_kids ? { kids: true } : {}),
  };
}

export async function videoCards(ids: string[], viewerId?: string | null) {
  if (!ids.length) return [];
  const { rows } = await run(
    `select ${CARD_COLUMNS}, ${progressColumn(viewerId)} position
     from videos v join channels c on c.id = v.channel_id
     where v.id in (${ids.map(() => "?").join(", ")}) and v.status = 'ready'`,
    ids,
  );
  const byId = new Map(rows.map((r) => [r.id as string, toCard(r)]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

export async function getVideo(id: string, viewerId?: string | null): Promise<VideoDetail | null> {
  const { rows } = await run(
    `select v.*, ${progressColumn(viewerId)} position,
       c.id channel_id, c.handle, c.name channel_name, c.avatar_id, c.verified, c.user_id owner_id,
       c.watermark_id, c.watermark_mode, c.watermark_start, c.hidden_at, c.partner, c.watch_terms_at, c.clips_off, ${PAID}, ${COLLABS}, ${advanced()},
       ${CLAIMED} claimed, ${BLOCKED_FOR} blocked_for
     from videos v join channels c on c.id = v.channel_id where v.id = ?`,
    [id],
  );
  const r = rows[0];
  if (!r) return null;
  if ((r.visibility === "private" || r.hidden_at) && !(await channelsOf(viewerId)).has(r.channel_id as string) && (r.hidden_at || !(await sharedWith(id, viewerId)))) return null;
  const card = toCard(r);
  const [tested, languages, preferred, captions, music, [channel]] = await Promise.all([
    testTitle(id, viewerId),
    run("select lang, title, description, audio, audio_auto from video_languages where video_id = ?", [id]),
    preferredLanguages(),
    run("select lang, label, auto from captions where video_id = ? order by auto, label", [id]),
    run("select t.id, t.title, t.artist from video_music m join audio_tracks t on t.id = m.track_id where m.video_id = ? order by m.created_at", [id]),
    localizeChannels([card.channel]),
  ]);
  const original = r.language as string | null;
  const texts = languages.rows.filter((l) => l.title);
  const text = texts.find((l) => l.lang === pickLanguage(original, texts.map((t) => t.lang as string), preferred));
  const dubs = original ? languages.rows.filter((l) => l.audio === "published") : [];
  const description = (text?.description || r.description) as string;
  const { version, hls, storyboard } = videoFiles(r);
  const ads = videoAds(r);
  const stream = streamSettings(r.stream);
  const replay = Boolean(stream) && r.live === "ended" && r.status === "processing" && Number(r.duration) > 0;
  const earns = r.partner === "partner" && r.watch_terms_at != null && adState(ads.on, ads.rating, Boolean(r.age_restricted)) === "on";
  const monetized = (r.claimed ? !r.age_restricted : earns) && (r.live == null || r.live === "ended");
  return {
    ...card,
    channel,
    title: (text?.title ?? tested ?? r.title) as string,
    description,
    blockedFor: r.blocked_for as string | null,
    links: Boolean(r.advanced),
    chapters: r.advanced ? parseChapters(description, card.duration) : [],
    language: original,
    audioTracks: dubs.length
      ? [
          { lang: original!, name: `${languageName(original!)} original`, original: true, auto: false },
          ...dubs.map((d) => ({ lang: d.lang as string, name: languageName(d.lang as string), original: false, auto: Boolean(d.audio_auto) })),
        ].sort((a, b) => a.name.localeCompare(b.name))
      : [],
    audioLang: pickLanguage(original, dubs.map((d) => d.lang as string), preferred),
    likes: Number(r.likes),
    dislikes: Number(r.dislikes),
    commentCount: Number(r.comment_count),
    commentsMode: r.comments as CommentMode,
    showLikes: Boolean(r.show_likes),
    visibility: (r.visibility === "members" ? "public" : r.visibility) as VideoDetail["visibility"],
    membersOnly: r.visibility === "members",
    paidPromotion: Boolean(r.paid_promotion),
    altered: Boolean(r.altered),
    embeddable: Boolean(r.embeddable ?? 1) && (Boolean(r.advanced) || r.live == null || r.live === "ended"),
    commentsSort: r.comments_sort === "newest" ? "newest" : "top",
    monetized,
    adBreaks: monetized && !r.is_short ? adTimes(ads) : [],
    locked: r.blocked_for != null || (r.visibility === "members" && !(await canWatchMembersOnly(id, viewerId))),
    status: r.status as VideoDetail["status"],
    width: Number(r.width),
    height: Number(r.height),
    qualities: JSON.parse(r.qualities as string) as number[],
    hls: stream && (r.live === "live" || replay) ? `/stream/${id}/live/master.m3u8` : hls,
    dvr: Boolean(stream?.dvr),
    latency: stream?.latency ?? "normal",
    replay,
    waiting: r.live === "upcoming" && r.live_scheduled_at == null,
    liveStartedAt: r.live_started_at == null ? null : Number(r.live_started_at),
    liveEndedAt: r.live_ended_at == null ? null : Number(r.live_ended_at),
    watermark: r.watermark_id
      ? { src: `/media/${r.watermark_id}`, mode: r.watermark_mode === "custom" || r.watermark_mode === "entire" ? r.watermark_mode : "end", start: Number(r.watermark_start) }
      : null,
    storyboard,
    music: music.rows.map((m) => ({ id: m.id as string, title: m.title as string, artist: (m.artist as string | null) ?? null })),
    captions: captions.rows.map((c) => ({
      lang: c.lang as string,
      label: c.label as string,
      url: `/stream/${id}/captions/${c.lang}.vtt${version}`,
      auto: Boolean(c.auto),
    })),
    category: r.category as string,
    tags: JSON.parse(r.tags as string) as string[],
    madeForKids: Boolean(r.made_for_kids),
    location: r.location as string | null,
    remix: r.remix as Remix,
    clips: !r.clips_off,
    ageRestricted: Boolean(r.age_restricted),
    ownerId: r.owner_id as string,
  };
}

export async function createVideo(channelId: string, fileName: string, draft = false) {
  const id = videoId();
  const now = Date.now();
  const { rows } = await run("select upload_defaults, audience from channels where id = ?", [channelId]);
  const d = readDefaults(rows[0]?.upload_defaults);
  const row = {
    id,
    channel_id: channelId,
    title: d.title || fileName.replace(/\.[^.]+$/, "").slice(0, 100) || "Untitled",
    description: d.description,
    tags: JSON.stringify(d.tags),
    category: d.category,
    license: d.license,
    language: d.language,
    caption_cert: d.captionCert,
    made_for_kids: rows[0]?.audience === "yes" ? 1 : 0,
    comments: d.comments,
    comments_who: d.commentsWho,
    comments_wait: d.commentsWait,
    comments_sort: d.commentsSort,
    show_likes: d.showLikes ? 1 : 0,
    file_name: fileName,
    draft: draft ? 1 : 0,
    status: "uploading",
    created_at: now,
    updated_at: now,
  };
  await run(`insert into videos (${Object.keys(row).join(", ")}) values (${placeholders(Object.keys(row).length)})`, Object.values(row));
  await indexVideo(id);
  return id;
}

export async function indexVideo(id: string) {
  await run("delete from videos_fts where id = ?", [id]);
  const { rows } = await run(
    `select v.title, v.description, v.tags, v.location, c.name,
       (select group_concat(title, ' ') from video_languages where video_id = v.id) titles, (select group_concat(description, ' ') from video_languages where video_id = v.id) descriptions,
       (select group_concat(k.name, ' ') from video_collaborators x join channels k on k.id = x.channel_id where x.video_id = v.id and x.accepted_at is not null) partners
     from videos v join channels c on c.id = v.channel_id where v.id = ?`,
    [id],
  );
  const r = rows[0];
  if (!r) return;
  const tags = (JSON.parse(r.tags as string) as string[]).join(" ");
  const join = (...parts: unknown[]) => parts.filter(Boolean).join(" ");
  await run("insert into videos_fts (id, title, description, tags, channel) values (?, ?, ?, ?, ?)", [id, join(r.title, r.titles), join(r.description, r.descriptions), join(tags, r.location), join(r.name, r.partners)]);
}
