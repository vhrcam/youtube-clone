"use server";

import { parseChapters } from "../chapters";
import { creditLine } from "../credits";
import { relatedVideos, type RelatedFilter } from "../feed";
import { setVideoReaction, type Reaction } from "../reactions";
import { viewer } from "../session";
import { nextShorts, sponsoredShort } from "../shorts";
import { getSound } from "../sounds";
import { getVideo } from "../videos";
import { ensureViewerKey } from "../viewerKey";

async function me() {
  const user = await viewer();
  if (!user) throw new Error("Sign in first");
  return user.id;
}

export async function reactToVideo(videoId: string, value: Reaction) {
  const userId = await me();
  if (value !== 1 && value !== -1 && value !== 0) return;
  if (!(await getVideo(videoId, userId))) return;
  await setVideoReaction(userId, videoId, value);
}

export async function shareInfo(videoId: string) {
  const video = await getVideo(videoId, (await viewer())?.id);
  if (!video || (video.status !== "ready" && !video.replay && !video.waiting)) return null;
  return { title: video.title, description: video.description.slice(0, 256), embeddable: video.embeddable };
}

export async function loadRelated(videoId: string, filter: RelatedFilter, cursor: string | null) {
  return relatedVideos(videoId, (await viewer())?.id ?? null, { filter, cursor });
}

export async function loadShorts(seen: string[]) {
  return nextShorts((await viewer())?.id ?? null, seen.filter((id) => typeof id === "string").slice(0, 500), Date.now());
}

export async function loadShortsAd() {
  await ensureViewerKey();
  return sponsoredShort((await viewer())?.id ?? null);
}

export async function loadSound(id: string) {
  return getSound(String(id), (await viewer())?.id ?? null);
}

export async function queueVideo(videoId: string) {
  const user = await viewer();
  const video = await getVideo(videoId, user?.id);
  if (!video || (video.status !== "ready" && !video.replay) || video.isShort) return null;
  const live = video.live === "live";
  return {
    item: { id: video.id, title: video.title, channel: creditLine(video), thumbnail: video.thumbnail, duration: video.duration, live },
    player: {
      id: video.id,
      title: video.title,
      hls: video.hls,
      duration: video.duration,
      poster: video.thumbnail,
      channel: { name: creditLine(video), handle: video.channel.handle },
      storyboard: video.storyboard,
      captions: video.captions,
      chapters: parseChapters(video.description, video.duration),
      start: 0,
      captionsAlways: Boolean(user?.captionsAlways),
      next: null,
      live: live || undefined,
      dvr: video.dvr,
      latency: video.latency,
      watching: video.watching,
      paidPromotion: video.paidPromotion,
      embeddable: video.embeddable,
    },
  };
}
