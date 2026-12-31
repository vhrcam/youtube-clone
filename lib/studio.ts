import "server-only";
import { existsSync } from "node:fs";
import { settleTests, startTest } from "./abStudio";
import { type AdState, adState } from "./adTypes";
import { access } from "./access";
import type { Details } from "./actions/studio";
import { archive, sweepLiveFolders } from "./broadcast";
import { communityFor, type Community } from "./community";
import { CLAIM, settleRemovals, tellMatches } from "./copyright";
import type { ClaimState } from "./copyrightTypes";
import { run } from "./db";
import path from "./path";
import { resumeEpisodes, syncFeeds } from "./podcasts";
import { INSTANT_COUNTDOWN, remindSoon, startPremieres } from "./premieres";
import { channelLevels, membershipsOpen } from "./memberships";
import { notifySubscribers } from "./notifications";
import { publishPosts } from "./posts";
import { settlePromotions } from "./promotions";
import { PLAYLIST_ORDER, type PlaylistCard } from "./playlists";
import type { Ability } from "./roles";
import { streamSettings } from "./streamTypes";
import { enqueue, finishVideo, runJob, videoDir } from "./transcode";
import { type CommentMode, readDefaults, type Remix, type UploadDefaults } from "./videoOptions";
import { thumbnailUrl } from "./videos";

export async function publishIfReady(id: string) {
  const now = Date.now();
  const { rows } = await run(
    `update videos set published_at = ?, scheduled_at = null where id = ? and status = 'ready' and visibility in ('public', 'members')
       and published_at is null and (scheduled_at is null or scheduled_at <= ?) returning id`,
    [now, id, now],
  );
  if (!rows.length) return;
  await run("update videos set premiere_at = max(premiere_at, ?) where id = ? and premiere_at is not null", [now + INSTANT_COUNTDOWN, id]);
  await notifySubscribers(id);
  await tellMatches(id);
  await startTest(id);
}

export async function openToAll(id: string) {
  await run("update videos set visibility = 'public', member_levels = null, public_at = null, published_at = ? where id = ?", [Date.now(), id]);
  await notifySubscribers(id);
}

export async function publishScheduled() {
  const { rows: early } = await run("select id from videos where public_at <= ? and visibility = 'members' and status = 'ready'", [Date.now()]);
  for (const r of early) await openToAll(r.id as string);
  const { rows } = await run("select id from videos where scheduled_at is not null and scheduled_at <= ? and status = 'ready'", [Date.now()]);
  for (const r of rows) {
    await run("update videos set visibility = 'public' where id = ?", [r.id]);
    await publishIfReady(r.id as string);
  }
}

export async function resumeProcessing() {
  await run("update videos set status = 'failed', error = 'This upload was interrupted.' where status = 'uploading'");
  const { rows } = await run(
    "select id, stream, status from videos where (status = 'processing' or finishing = 1) and id not in (select video_id from podcast_episodes where video_id is not null)",
  );
  for (const r of rows) {
    const id = r.id as string;
    if (r.status === "ready") runJob(`finish:${id}`, () => publishIfReady(id).then(() => finishVideo(id)));
    else if (r.stream) await archive(id);
    else if (existsSync(path.join(videoDir(id), "source"))) enqueue(id, publishIfReady);
  }
  await resumeEpisodes();
}

const g = globalThis as typeof globalThis & { __ytScheduler?: ReturnType<typeof setInterval> };
export function startScheduler() {
  g.__ytScheduler ??= setInterval(() => {
    publishScheduled().catch(() => {});
    settleRemovals().catch(() => {});
    startPremieres().catch(() => {});
    remindSoon().catch(() => {});
    syncFeeds().catch(() => {});
    settlePromotions().catch(() => {});
    settleTests().catch(() => {});
    publishPosts().catch(() => {});
    sweepLiveFolders().catch(() => {});
  }, 60_000);
}

export type StudioVideo = {
  id: string;
  title: string;
  description: string;
  thumbnail: string;
  duration: number;
  isShort: boolean;
  visibility: "public" | "unlisted" | "private" | "members";
  status: "uploading" | "processing" | "waiting" | "ready" | "failed";
  progress: number;
  error: string | null;
  views: number;
  likes: number;
  dislikes: number;
  comments: number;
  publishedAt: number | null;
  scheduledAt: number | null;
  publicAt: number | null;
  createdAt: number;
  live: "upcoming" | "live" | "ended" | null;
  room: string | null;
  draft: boolean;
  copyright: ClaimState;
  premiereAt: number | null;
  liveAt: number | null;
  madeForKids: boolean;
  ageRestricted: boolean;
  ads: AdState;
};

const TAB_FILTER = {
  videos: "live is null and (is_short = 0 or status != 'ready')",
  shorts: "live is null and is_short = 1 and status = 'ready'",
  live: "live is not null",
};

const controlRoom = (id: string, stream: unknown) => `/studio/live/${streamSettings(stream)?.source === "webcam" ? "webcam" : "stream"}?v=${id}`;

export async function studioVideos(channelId: string, tab: keyof typeof TAB_FILTER): Promise<StudioVideo[]> {
  const { rows } = await run(
    `select v.*, ${CLAIM} copyright from videos v where channel_id = ? and ${TAB_FILTER[tab]} order by created_at desc`,
    [channelId],
  );
  return rows.map((r) => ({
      id: r.id as string,
      title: r.title as string,
      description: r.description as string,
      thumbnail: thumbnailUrl(r.id as string, r.updated_at, "mqdefault"),
      duration: Number(r.duration),
      isShort: Boolean(r.is_short),
      visibility: r.visibility as StudioVideo["visibility"],
      status: r.status as StudioVideo["status"],
      progress: Number(r.progress),
      error: (r.error as string | null) ?? null,
      views: Number(r.views),
      likes: Number(r.likes),
      dislikes: Number(r.dislikes),
      comments: Number(r.comment_count),
      publishedAt: r.published_at == null ? null : Number(r.published_at),
      scheduledAt: r.scheduled_at == null ? null : Number(r.scheduled_at),
      publicAt: r.public_at == null ? null : Number(r.public_at),
      createdAt: Number(r.created_at),
      live: (r.live as StudioVideo["live"]) ?? null,
      room: r.live === "live" || r.live === "upcoming" ? controlRoom(r.id as string, r.stream) : null,
      draft: Boolean(r.draft),
      copyright: r.copyright as ClaimState,
      premiereAt: r.premiere_at == null ? null : Number(r.premiere_at),
      liveAt: r.live === "upcoming" && r.live_scheduled_at != null ? Number(r.live_scheduled_at) : null,
      madeForKids: Boolean(r.made_for_kids),
      ageRestricted: Boolean(r.age_restricted),
      ads: adState(Boolean(r.ads_on), r.ad_rating ? (JSON.parse(r.ad_rating as string) as string[]) : null, Boolean(r.age_restricted)),
    }));
}

export async function studioVideo(id: string, ability: Ability = "edit") {
  const me = await access(ability);
  if (!me) return null;
  const { rows } = await run(`select v.*, c.partner, ${CLAIM} copyright from videos v join channels c on c.id = v.channel_id where v.id = ? and v.channel_id = ?`, [id, me.channel.id]);
  return rows[0] ?? null;
}

export const optionsVideo = (v: Record<string, unknown>) => ({
  id: v.id as string,
  title: v.title as string,
  thumbnail: thumbnailUrl(v.id as string, v.updated_at),
  duration: Number(v.duration),
  views: Number(v.views),
  createdAt: Number(v.created_at),
  publishedAt: v.published_at == null ? null : Number(v.published_at),
  scheduledAt: v.scheduled_at == null ? null : Number(v.scheduled_at),
  live: v.live as string | null,
  status: v.status as string,
  visibility: v.visibility as string,
});

export type StudioPlaylist = PlaylistCard & { format: "podcast" | "course" | null };

export async function studioPlaylists(userId: string): Promise<StudioPlaylist[]> {
  const items = "from playlist_items i join videos v on v.id = i.video_id where i.playlist_id = p.id and v.status = 'ready'";
  const { rows } = await run(
    `select p.id, p.title, p.visibility, p.updated_at, p.format, c.name, c.handle,
       (select count(*) ${items}) count,
       (select v.id || ':' || v.updated_at ${items} order by ${PLAYLIST_ORDER} limit 1) first
     from playlists p left join channels c on c.user_id = p.user_id
     where p.user_id = ? and p.kind = 'custom' order by p.updated_at desc`,
    [userId],
  );
  return rows.map((r) => {
    const [first, version] = typeof r.first === "string" ? r.first.split(":") : [null, null];
    return {
      id: r.id as string,
      title: r.title as string,
      visibility: r.visibility as PlaylistCard["visibility"],
      kind: "custom",
      count: Number(r.count),
      thumbnail: first ? thumbnailUrl(first, version) : null,
      firstVideo: first,
      updatedAt: Number(r.updated_at),
      owner: { name: (r.name as string | null) ?? "", handle: (r.handle as string | null) ?? null },
      format: r.format === "podcast" || r.format === "course" ? r.format : null,
    };
  });
}

export function videoDetails(v: Record<string, unknown>): Details {
  return {
    title: v.title as string,
    description: v.description as string,
    tags: JSON.parse(v.tags as string) as string[],
    category: v.category as string,
    madeForKids: Boolean(v.made_for_kids),
    ageRestricted: Boolean(v.age_restricted),
    comments: v.comments as CommentMode,
    commentsWho: v.comments_who as Details["commentsWho"],
    commentsWait: Number(v.comments_wait),
    license: v.license === "cc" ? "cc" : "youtube",
    thumb: v.thumb as string,
    visibility: v.visibility as Details["visibility"],
    memberLevel: v.member_levels ? (JSON.parse(v.member_levels as string) as string[])[0] : null,
    scheduledAt: (v.scheduled_at ?? v.public_at) == null ? null : Number(v.scheduled_at ?? v.public_at),
    paidPromotion: Boolean(v.paid_promotion),
    altered: Boolean(v.altered),
    embeddable: Boolean(v.embeddable),
    notifySubscribers: Boolean(v.notify_subscribers),
    commentsSort: v.comments_sort === "newest" ? "newest" : "top",
    showLikes: Boolean(v.show_likes),
    language: v.language as string | null,
    captionCert: v.caption_cert as string | null,
    recordedOn: v.recorded_on as string | null,
    location: (v.location as string | null) ?? "",
    remix: v.remix as Remix,
  };
}

export async function introChoices(channelId: string) {
  const { rows } = await run(
    `select v.id, v.title, v.updated_at, v.duration, v.views from videos v
     where v.channel_id = ? and v.visibility = 'unlisted' and v.status = 'ready' and coalesce(v.live, 'ended') = 'ended' and v.made_for_kids = 0 and ${CLAIM} is null order by v.created_at desc`,
    [channelId],
  );
  return rows.map((r) => ({ id: r.id as string, title: r.title as string, thumbnail: thumbnailUrl(r.id as string, r.updated_at, "mqdefault"), duration: Number(r.duration), views: Number(r.views) }));
}

export async function videoLevels(channelId: string) {
  return (await membershipsOpen(channelId)) ? (await channelLevels(channelId)).map(({ id, name }) => ({ id, name })) : null;
}

export async function videoPlaylists(ownerId: string, videoId: string) {
  const { rows } = await run(
    `select p.id, p.title, p.visibility, exists (select 1 from playlist_items i where i.playlist_id = p.id and i.video_id = ?) has
     from playlists p where p.user_id = ? and p.kind = 'custom' order by p.updated_at desc`,
    [videoId, ownerId],
  );
  return rows.map((r) => ({ id: r.id as string, title: r.title as string, visibility: r.visibility as "public" | "unlisted" | "private", has: Boolean(r.has) }));
}

export type ChannelSettings = {
  country: string | null;
  keywords: string;
  currency: string;
  hype: boolean;
  audience: "yes" | "no" | null;
  maskCaptions: boolean;
  contextualAds: boolean;
  clips: boolean;
  uploadDefaults: UploadDefaults;
  community: Community;
};

export async function channelSettings(channelId: string): Promise<ChannelSettings> {
  const { rows } = await run("select country, keywords, currency, hype_off, audience, mask_captions, contextual_ads, clips_off, upload_defaults from channels where id = ?", [channelId]);
  const r = rows[0];
  return {
    country: (r?.country as string | null) ?? null,
    keywords: (r?.keywords as string | undefined) ?? "",
    currency: (r?.currency as string | undefined) ?? "USD",
    hype: !r?.hype_off,
    audience: (r?.audience as ChannelSettings["audience"]) ?? null,
    maskCaptions: r?.mask_captions !== 0,
    contextualAds: Boolean(r?.contextual_ads),
    clips: !r?.clips_off,
    uploadDefaults: readDefaults(r?.upload_defaults),
    community: await communityFor(channelId),
  };
}

export const isPartner = async (channelId: string) => (await run("select partner from channels where id = ?", [channelId])).rows[0]?.partner === "partner";

export type PartnerStatus = "notify" | "review" | "partner" | null;

export type EarnProgress = {
  status: PartnerStatus;
  subscribers: number;
  uploads90: number;
  watchHours365: number;
  shortsViews90: number;
};

export async function earnProgress(channelId: string, now: number): Promise<EarnProgress> {
  const day = 86_400_000;
  const [channel, uploads, watch, shorts] = await Promise.all([
    run("select subscriber_count, partner from channels where id = ?", [channelId]),
    run("select count(*) n from videos where channel_id = ? and visibility = 'public' and published_at >= ?", [channelId, now - 90 * day]),
    run(
      `select coalesce(sum(vv.watch_seconds), 0) seconds from video_views vv join videos v on v.id = vv.video_id
       where v.channel_id = ? and v.visibility = 'public' and v.is_short = 0 and vv.source is not 'ad' and vv.created_at >= ?`,
      [channelId, now - 365 * day],
    ),
    run(
      `select count(*) n from video_views vv join videos v on v.id = vv.video_id
       where v.channel_id = ? and v.visibility = 'public' and v.is_short = 1 and vv.source is not 'ad' and vv.created_at >= ?`,
      [channelId, now - 90 * day],
    ),
  ]);
  return {
    status: (channel.rows[0]?.partner as PartnerStatus) ?? null,
    subscribers: Number(channel.rows[0]?.subscriber_count ?? 0),
    uploads90: Number(uploads.rows[0]?.n ?? 0),
    watchHours365: Number(watch.rows[0]?.seconds ?? 0) / 3600,
    shortsViews90: Number(shorts.rows[0]?.n ?? 0),
  };
}

export const TIERS = {
  fan: { subscribers: 500, uploads: 3, watchHours: 3000, shortsViews: 3_000_000 },
  ads: { subscribers: 1000, uploads: 0, watchHours: 4000, shortsViews: 10_000_000 },
};

export function eligible(p: EarnProgress, tier: keyof typeof TIERS) {
  const t = TIERS[tier];
  return p.subscribers >= t.subscribers && p.uploads90 >= t.uploads && (p.watchHours365 >= t.watchHours || p.shortsViews90 >= t.shortsViews);
}
