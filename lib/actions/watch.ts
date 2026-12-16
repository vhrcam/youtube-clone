"use server";

import { relatedVideos, type RelatedFilter } from "../feed";
import { setVideoReaction, type Reaction } from "../reactions";
import { viewer } from "../session";
import { nextShorts } from "../shorts";
import { getVideo } from "../videos";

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
  if (!video || video.status !== "ready") return null;
  return { title: video.title, description: video.description.slice(0, 256) };
}

export async function loadRelated(videoId: string, filter: RelatedFilter, cursor: string | null) {
  return relatedVideos(videoId, (await viewer())?.id ?? null, { filter, cursor });
}

export async function loadShorts(seen: string[]) {
  return nextShorts((await viewer())?.id ?? null, seen.filter((id) => typeof id === "string").slice(0, 500), Date.now());
}
