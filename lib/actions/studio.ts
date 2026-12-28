"use server";

import { execFile } from "node:child_process";
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { abReport, detailsChanged, startTest } from "../abStudio";
import { access, DENIED } from "../access";
import { videoAds } from "../adBreaks";
import { discardBroadcast } from "../broadcast";
import { CATEGORIES } from "../categories";
import { saveCommunity } from "../community";
import { removedBy } from "../copyright";
import { publish } from "../live";
import { channelLevels, membershipsOpen } from "../memberships";
import { INSTANT_COUNTDOWN } from "../premieres";
import { run } from "../db";
import { LANGUAGES } from "../languages";
import { addToPlaylist, createPlaylist, removeFromPlaylist } from "../playlists";
import type { Ability } from "../roles";
import { channelSettings, type ChannelSettings, earnProgress, eligible, publishIfReady, startScheduler, studioVideo, videoDetails, videoPlaylists } from "../studio";
import { videoDir, writeThumbnail } from "../transcode";
import { CERTIFICATES, CHAT_HOLDS, COMMENT_MODES, COMMENTERS, type Commenters, type CommentMode, isWait, POST_HOLDS, type Remix, REMIXES } from "../videoOptions";
import { indexVideo } from "../videos";

const exec = promisify(execFile);

function tagList(tags: string[]) {
  const list: string[] = [];
  for (const tag of tags.map((t) => t.trim())) if (tag && [...list, tag].join(",").length <= 500) list.push(tag);
  return list;
}

async function setVideoPlaylists(videoId: string, wanted: string[]) {
  const me = await access("edit");
  if (!me) return;
  for (const p of await videoPlaylists(me.ownerId, videoId)) {
    if (p.has === wanted.includes(p.id)) continue;
    if (p.has) await removeFromPlaylist(me, p.id, videoId);
    else await addToPlaylist(me, p.id, videoId);
  }
}

async function mine(id: string, ability?: Ability) {
  const video = await studioVideo(id, ability);
  if (!video) throw new Error("Video not found");
  return video;
}

export type Details = {
  title: string;
  description: string;
  tags: string[];
  category: string;
  madeForKids: boolean;
  ageRestricted: boolean;
  comments: CommentMode;
  commentsWho?: Commenters;
  commentsWait?: number;
  license: "youtube" | "cc";
  thumb: string;
  visibility?: "public" | "unlisted" | "private" | "members";
  memberLevel?: string | null;
  scheduledAt?: number | null;
  premiere?: boolean;
  paidPromotion?: boolean;
  altered?: boolean;
  embeddable?: boolean;
  notifySubscribers?: boolean;
  commentsSort?: "top" | "newest";
  showLikes?: boolean;
  playlists?: string[];
  language?: string | null;
  captionCert?: string | null;
  recordedOn?: string | null;
  location?: string;
  remix?: Remix;
};

export async function loadVideoPlaylists(videoId: string) {
  const me = await access("view");
  return me ? videoPlaylists(me.ownerId, videoId) : [];
}

export async function loadDraft(id: string) {
  const video = await studioVideo(id);
  if (!video) return null;
  const [{ uploadDefaults }, playlists, test, thumbs] = await Promise.all([channelSettings(video.channel_id as string), loadVideoPlaylists(id), abReport(id), readdir(path.join(videoDir(id), "thumbs")).catch(() => [] as string[])]);
  return {
    fileName: (video.file_name as string | null) ?? "",
    details: { ...videoDetails(video), visibility: uploadDefaults.visibility as Details["visibility"], playlists: playlists.filter((p) => p.has).map((p) => p.id) },
    ads: videoAds(video),
    customThumb: thumbs.includes("custom.jpg") ? `/api/upload/${id}/thumb/custom?v=${video.updated_at}` : null,
    test,
  };
}

export async function reuseDetails(id: string): Promise<Partial<Details> | null> {
  const video = await studioVideo(id);
  if (!video) return null;
  const details: Partial<Details> = videoDetails(video);
  for (const key of ["thumb", "visibility", "memberLevel", "scheduledAt"] as const) delete details[key];
  return details;
}

export async function saveDetails(id: string, d: Details, draft = false) {
  const video = await studioVideo(id);
  if (!video) return { error: DENIED };
  const title = d.title.trim().slice(0, 100);
  if (!title) return { error: "Your video needs a title" };
  if (/[<>]/.test(title)) return { error: "Titles can't contain < or >" };
  const thumb = ["auto1", "auto2", "auto3", "custom"].includes(d.thumb) ? d.thumb : (video.thumb as string);
  const removed = Boolean(await removedBy(id));
  const now = Date.now();
  const premiereAt = d.premiere && !removed && !draft ? (d.scheduledAt && d.scheduledAt > now ? d.scheduledAt : now + INSTANT_COUNTDOWN) : null;
  const wanted = removed || draft ? "private" : premiereAt ? "public" : (d.visibility ?? (video.visibility as string));
  const levels = wanted === "members" && (await membershipsOpen(video.channel_id as string)) ? await channelLevels(video.channel_id as string) : null;
  const visibility = wanted === "members" && !levels ? "private" : wanted;
  const memberLevels = levels && d.memberLevel && levels.some((l) => l.id === d.memberLevel) ? JSON.stringify([d.memberLevel]) : null;
  const scheduled = !draft && !premiereAt && visibility === "private" && d.scheduledAt && d.scheduledAt > now ? d.scheduledAt : null;
  if (premiereAt) await run("update videos set premiere_at = ?, premiere_notified = 0, reminder_sent = 0 where id = ?", [premiereAt, id]);
  else if (d.premiere === false && Number(video.premiere_at ?? 0) > now) await run("update videos set premiere_at = null where id = ?", [id]);
  await run(
    `update videos set title = ?, description = ?, tags = ?, category = ?, made_for_kids = ?, age_restricted = ?, comments = ?,
       license = ?, thumb = ?, visibility = ?, member_levels = ?, scheduled_at = ?, draft = ?, updated_at = ? where id = ?`,
    [
      title,
      d.description.slice(0, 5000),
      JSON.stringify(tagList(d.tags)),
      CATEGORIES.includes(d.category) ? d.category : "People & Blogs",
      d.madeForKids ? 1 : 0,
      d.ageRestricted ? 1 : 0,
      COMMENT_MODES.includes(d.comments) ? d.comments : "on",
      d.license === "cc" ? "cc" : "youtube",
      thumb,
      ["public", "unlisted", "private", "members"].includes(visibility) ? visibility : "private",
      memberLevels,
      scheduled,
      draft ? 1 : 0,
      now,
      id,
    ],
  );
  const flag = (v: boolean | undefined, current: unknown) => (v === undefined ? Number(current) : v ? 1 : 0);
  await run("update videos set paid_promotion = ?, altered = ?, embeddable = ?, notify_subscribers = ?, comments_sort = ?, show_likes = ?, comments_who = ?, comments_wait = ? where id = ?", [
    flag(d.paidPromotion, video.paid_promotion),
    flag(d.altered, video.altered),
    flag(d.embeddable, video.embeddable),
    flag(d.notifySubscribers, video.notify_subscribers),
    d.commentsSort === "newest" || d.commentsSort === "top" ? d.commentsSort : (video.comments_sort as string),
    flag(d.showLikes, video.show_likes),
    d.commentsWho && d.commentsWho in COMMENTERS ? d.commentsWho : (video.comments_who as string),
    isWait(d.commentsWait) ? d.commentsWait : Number(video.comments_wait),
    id,
  ]);
  const text = (v: string | null | undefined, current: unknown, ok: (v: string) => boolean) => (v === undefined ? (current as string | null) : v && ok(v) ? v : null);
  await run("update videos set language = ?, caption_cert = ?, recorded_on = ?, location = ?, remix = ? where id = ?", [
    text(d.language, video.language, (v) => LANGUAGES.some(([code]) => code === v)),
    text(d.captionCert, video.caption_cert, (v) => v in CERTIFICATES),
    text(d.recordedOn, video.recorded_on, (v) => /^\d{4}-\d{2}-\d{2}$/.test(v)),
    text(d.location?.trim().slice(0, 100), video.location, () => true),
    d.remix && d.remix in REMIXES ? d.remix : (video.remix as string),
    id,
  ]);
  if (d.playlists) await setVideoPlaylists(id, d.playlists);
  await indexVideo(id);
  if (title !== video.title || thumb !== video.thumb) await detailsChanged(id);
  if (visibility === "public" || visibility === "members") await publishIfReady(id);
  await startTest(id);
  if (scheduled) startScheduler();
  return { ok: true as const };
}

export async function uploadThumbnail(id: string, form: FormData) {
  const video = await studioVideo(id);
  if (!video) return { error: DENIED };
  const file = form.get("file");
  if (!(file instanceof File) || !/^image\/(jpeg|png|gif|webp)$/.test(file.type)) return { error: "Choose a JPG, PNG or GIF image" };
  if (file.size > 2 * 1024 * 1024) return { error: "Thumbnails can be up to 2 MB" };
  await writeThumbnail(Buffer.from(await file.arrayBuffer()), videoDir(id), "custom", Number(video.height) > Number(video.width));
  await run("update videos set thumb = 'custom', updated_at = ? where id = ?", [Date.now(), id]);
  await detailsChanged(id);
  return { ok: true as const };
}

export async function uploadCaptions(id: string, form: FormData) {
  if (!(await studioVideo(id, "subtitles"))) return { error: DENIED };
  const file = form.get("file");
  const lang = String(form.get("lang") ?? "en").toLowerCase().replace(/[^a-z-]/g, "").slice(0, 10) || "en";
  const label = String(form.get("label") ?? "English").slice(0, 40) || "English";
  if (!(file instanceof File) || !/\.(srt|vtt)$/i.test(file.name)) return { error: "Choose an .srt or .vtt file" };
  const dir = path.join(videoDir(id), "captions");
  await mkdir(dir, { recursive: true });
  const source = path.join(dir, `${lang}.source${path.extname(file.name).toLowerCase()}`);
  await writeFile(source, Buffer.from(await file.arrayBuffer()));
  try {
    await exec("ffmpeg", ["-v", "error", "-y", "-i", source, path.join(dir, `${lang}.vtt`)]);
  } catch {
    return { error: "We couldn't read that caption file" };
  } finally {
    await rm(source, { force: true });
  }
  await run(
    `insert into captions (id, video_id, lang, label, path, auto, created_at) values (?, ?, ?, ?, ?, 0, ?)
     on conflict (id) do update set label = excluded.label, created_at = excluded.created_at`,
    [`${id}-${lang}`, id, lang, label, `videos/${id}/captions/${lang}.vtt`, Date.now()],
  );
  return { ok: true as const };
}

export async function deleteVideo(id: string) {
  const video = await mine(id);
  const draft = video.published_at == null && video.scheduled_at == null && !video.live;
  if (!draft && !(await access("manage"))) return { error: DENIED };
  if (video.stream) await discardBroadcast(id);
  await run("delete from videos_fts where id = ?", [id]);
  await run("delete from videos where id = ?", [id]);
  await rm(videoDir(id), { recursive: true, force: true });
  if (video.stream) publish(`live:${id}`, "deleted", {});
  return { ok: true as const };
}

export async function deleteCaptions(id: string, lang: string) {
  await mine(id, "subtitles");
  const { rows } = await run("delete from captions where video_id = ? and lang = ? returning path", [id, lang]);
  for (const r of rows) await rm(path.join(videoDir(id), "captions", path.basename(r.path as string)), { force: true });
  return { ok: true as const };
}

export async function setPlaylistFormat(id: string, format: "podcast" | "course" | null) {
  const me = await access("edit");
  if (!me) throw new Error(DENIED);
  await run("update playlists set format = ?, updated_at = ? where id = ? and user_id = ? and kind = 'custom'", [format, Date.now(), id, me.ownerId]);
  return { ok: true as const };
}

export async function loadSettings() {
  const me = await access("view");
  return me && channelSettings(me.channel.id);
}

export async function saveSettings(s: ChannelSettings) {
  const me = await access("edit");
  if (!me) return { error: DENIED };
  const d = s.uploadDefaults;
  const defaults = {
    title: d.title.trim().slice(0, 100),
    description: d.description.slice(0, 5000),
    tags: d.tags.map((t) => t.trim()).filter(Boolean).slice(0, 30),
    visibility: ["public", "unlisted", "private"].includes(d.visibility) ? d.visibility : "private",
    category: CATEGORIES.includes(d.category) ? d.category : "People & Blogs",
    license: d.license === "cc" ? "cc" : "youtube",
    language: LANGUAGES.some(([code]) => code === d.language) ? d.language : null,
    captionCert: d.captionCert && d.captionCert in CERTIFICATES ? d.captionCert : null,
    comments: COMMENT_MODES.includes(d.comments) ? d.comments : "on",
    commentsWho: d.commentsWho in COMMENTERS ? d.commentsWho : "anyone",
    commentsWait: isWait(d.commentsWait) ? d.commentsWait : 0,
    commentsSort: d.commentsSort === "newest" ? "newest" : "top",
    showLikes: d.showLikes !== false,
  };
  await run("update channels set country = ?, keywords = ?, currency = ?, hype_off = ?, audience = ?, mask_captions = ?, contextual_ads = ?, clips_off = ?, upload_defaults = ? where id = ?", [
    s.country?.slice(0, 80) || null,
    s.keywords.slice(0, 500),
    s.currency.slice(0, 3).toUpperCase(),
    s.hype === false ? 1 : 0,
    s.audience === "yes" || s.audience === "no" ? s.audience : null,
    s.maskCaptions === false ? 0 : 1,
    s.contextualAds ? 1 : 0,
    s.clips === false ? 1 : 0,
    JSON.stringify(defaults),
    me.channel.id,
  ]);
  const c = s.community;
  await saveCommunity(me.channel.id, {
    blockedWords: Array.isArray(c?.blockedWords) ? c.blockedWords.map(String) : [],
    blockLinks: Boolean(c?.blockLinks),
    chat: c?.chat in CHAT_HOLDS ? c.chat : "basic",
    managers: Array.isArray(c?.managers) ? c.managers : [],
    moderators: Array.isArray(c?.moderators) ? c.moderators : [],
    approved: Array.isArray(c?.approved) ? c.approved : [],
    hidden: Array.isArray(c?.hidden) ? c.hidden : [],
    posts: { on: Boolean(c?.posts?.on), hold: c?.posts?.hold in POST_HOLDS ? c.posts.hold : "basic", wait: isWait(c?.posts?.wait) ? c.posts.wait : 86_400_000 },
  });
  return { ok: true as const };
}

export async function setEarnNotify(on: boolean) {
  const me = await access("edit");
  if (!me) return;
  await run("update channels set partner = ? where id = ? and (partner is null or partner = 'notify')", [on ? "notify" : null, me.channel.id]);
}

export async function applyToPartnerProgram() {
  const me = await access("manage");
  if (!me) return { error: DENIED };
  const p = await earnProgress(me.channel.id, Date.now());
  if (!eligible(p, "fan")) return { error: "Your channel isn't eligible yet" };
  await run("update channels set partner = 'review' where id = ? and (partner is null or partner = 'notify')", [me.channel.id]);
  return {};
}

export async function createStudioPlaylist(title: string, description: string, visibility: "public" | "unlisted" | "private") {
  const me = await access("edit");
  if (!me) return { error: DENIED };
  const name = title.trim().slice(0, 150);
  if (!name) return { error: "Your playlist needs a title" };
  const id = await createPlaylist(me.ownerId, name, ["public", "unlisted", "private"].includes(visibility) ? visibility : "private", description.slice(0, 5000));
  return { id };
}
