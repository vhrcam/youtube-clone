import "server-only";
import type { Screen } from "@/components/player/Interstitial";
import { channelsOf, sharedWith } from "./access";
import { shortsAd } from "./ads";
import type { Ad } from "./adTypes";
import { commentMode } from "./comments";
import { run } from "./db";
import { shortsShelf } from "./feed";
import { ownFirst, pickLanguage } from "./languages";
import { mediaUrl } from "./media";
import { OWN, type Actor } from "./playlists";
import type { Reaction } from "./reactions";
import { canWatchMembersOnly } from "./memberships";
import { restrictedMode } from "./restricted";
import type { ChannelRef } from "./session";
import type { Notify } from "./subscriptions";
import { localizeChannels, preferredLanguages, translations } from "./translations";
import type { CommentMode } from "./videoOptions";
import { BLOCKED_FOR, COLLABS, thumbnailUrl, toCollaborators, videoFiles } from "./videos";

export type Short = {
  id: string;
  title: string;
  description: string;
  hls: string;
  audioLang: string | null;
  autoDubbed: boolean;
  captions: { lang: string; label: string; url: string }[];
  duration: number;
  width: number;
  height: number;
  thumbnail: string;
  views: number;
  likes: number;
  showLikes: boolean;
  commentCount: number;
  commentsMode: CommentMode;
  kids: boolean;
  commentsSort: "top" | "newest";
  paidPromotion: boolean;
  altered: boolean;
  publishedAt: number;
  channel: { id: string; handle: string; name: string; avatar: string | null; verified: boolean; subscribers: number };
  collaborators?: ChannelRef[];
  reaction: Reaction;
  notify: Notify | null;
  saved: boolean;
  track: string | null;
  ad?: Ad;
};

export type ShortsStart = { short: Short } | { screen: Screen; by?: string } | { watch: string };

export type ShortsViewer = (Actor & { adult: boolean }) | null;

type Row = Record<string, unknown> & { audio_lang: string | null; captions: { lang: string; label: string }[] };

const BATCH = 5;

async function details(ids: string[], viewer: Actor | null) {
  if (!ids.length) return [];
  const me = viewer?.id ?? "";
  const query = run(
    `select v.id, ${BLOCKED_FOR} blocked_for, v.title, v.description, v.language, v.duration, v.width, v.height, v.views, v.likes, v.show_likes, v.comment_count, v.comments, v.comments_sort, v.paid_promotion, v.altered,
       v.published_at, v.created_at, v.updated_at, v.edited_at, v.visibility, v.status, v.is_short, v.age_restricted, v.made_for_kids,
       c.id channel_id, c.handle, c.name channel_name, c.avatar_id, c.verified, c.subscriber_count, ${COLLABS},
       (select r.value from video_reactions r where r.video_id = v.id and r.user_id = ?) reaction,
       (select s.notify from subscriptions s where s.channel_id = v.channel_id and s.user_id = ?) notify,
       exists (select 1 from playlist_items i join playlists p on p.id = i.playlist_id where ${OWN} and i.video_id = v.id) saved,
       (select m.track_id from video_music m where m.video_id = v.id order by m.created_at limit 1) track,
       (select json_group_array(json_object('lang', k.lang, 'label', k.label) order by k.auto, k.label) from captions k where k.video_id = v.id) captions,
       (select json_group_array(l.lang) from video_languages l where l.video_id = v.id and l.audio = 'published') dubs,
       exists (select 1 from video_languages l where l.video_id = v.id and l.audio = 'published' and l.audio_auto = 1) auto_dubbed
     from videos v join channels c on c.id = v.channel_id
     where v.id in (${ids.map(() => "?").join(", ")})`,
    [me, me, viewer?.ownerId ?? "", me, ...ids],
  );
  const [{ rows }, texts, preferred] = await Promise.all([query, translations(ids), preferredLanguages()]);
  const names = new Map((await localizeChannels(rows.map((r) => ({ id: r.channel_id as string, name: r.channel_name as string })))).map((c) => [c.id, c.name]));
  const byId = new Map(rows.map((r) => [r.id as string, r]));
  return ids.flatMap((id) => {
    const r = byId.get(id);
    const text = texts.get(id);
    if (!r) return [];
    const audio_lang = pickLanguage(r.language as string | null, JSON.parse(r.dubs as string), preferred);
    const captions = ownFirst(JSON.parse(r.captions as string) as Row["captions"], preferred);
    return [{ ...r, title: text?.title ?? r.title, description: text?.description || r.description, channel_name: names.get(r.channel_id as string), audio_lang, captions } as Row];
  });
}

function toShort(r: Row): Short {
  const collaborators = toCollaborators(r.collabs);
  const { version, hls } = videoFiles(r);
  return {
    id: r.id as string,
    title: r.title as string,
    description: r.description as string,
    hls,
    audioLang: r.audio_lang,
    autoDubbed: Boolean(r.auto_dubbed),
    captions: r.captions.map((c) => ({ ...c, url: `/stream/${r.id}/captions/${c.lang}.vtt${version}` })),
    duration: Number(r.duration),
    width: Number(r.width) || 720,
    height: Number(r.height) || 1280,
    thumbnail: thumbnailUrl(r.id as string, r.updated_at),
    views: Number(r.views),
    likes: r.show_likes ? Number(r.likes) : 0,
    showLikes: Boolean(r.show_likes),
    commentCount: Number(r.comment_count),
    commentsMode: commentMode(r.comments, r.made_for_kids),
    kids: Boolean(r.made_for_kids),
    commentsSort: r.comments_sort === "newest" ? "newest" : "top",
    paidPromotion: Boolean(r.paid_promotion),
    altered: Boolean(r.altered),
    publishedAt: Number(r.published_at ?? r.created_at),
    channel: {
      id: r.channel_id as string,
      handle: r.handle as string,
      name: r.channel_name as string,
      avatar: mediaUrl(r.avatar_id as string | null),
      verified: Boolean(r.verified),
      subscribers: Number(r.subscriber_count),
    },
    ...(collaborators.length ? { collaborators } : {}),
    reaction: Number(r.reaction ?? 0) as Reaction,
    notify: (r.notify as Notify | null) ?? null,
    saved: Boolean(r.saved),
    track: (r.track as string | null) ?? null,
  };
}

export async function shortsStart(id: string, viewer: ShortsViewer): Promise<ShortsStart | null> {
  const [r] = await details([id], viewer);
  if (!r || r.status !== "ready") return null;
  const team = (await channelsOf(viewer?.id)).has(r.channel_id as string);
  if (r.visibility === "private" && !team && !(await sharedWith(id, viewer?.id))) return { screen: viewer ? "closed" : "private" };
  if (!r.is_short) return { watch: id };
  if (r.blocked_for) return { screen: "claimed", by: r.blocked_for as string };
  if (r.visibility === "members" && !(await canWatchMembersOnly(id, viewer?.id ?? null))) return { screen: "members" };
  if (r.age_restricted && (await restrictedMode())) return { screen: "restricted" };
  if (r.age_restricted && !viewer?.adult && !team) return { screen: viewer ? "young" : "age" };
  return { short: toShort(r) };
}

export async function sponsoredShort(viewer: Actor | null): Promise<Short | null> {
  const ad = await shortsAd();
  const [r] = ad ? await details([ad.videoId], viewer) : [];
  return ad && r ? { ...toShort(r), ad } : null;
}

export async function nextShorts(viewer: Actor | null, seen: string[], now: number) {
  const skip = new Set(seen);
  const ids = (await shortsShelf(viewer?.id ?? null, now)).map((v) => v.id).filter((id) => !skip.has(id));
  const rows = await details(ids.slice(0, BATCH), viewer);
  return { items: rows.map(toShort), more: ids.length > BATCH };
}
