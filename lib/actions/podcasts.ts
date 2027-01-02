"use server";

import { refresh } from "next/cache";
import { access, DENIED } from "../access";
import { locked } from "../features";
import { disconnectFeed, publishFeed, readFeed, reuploadEpisode, submitFeed } from "../podcasts";

const BAD_URL = { error: "Enter a valid RSS feed URL" };

function feedUrl(raw: string) {
  const url = URL.parse(raw.trim());
  return url && /^https?:$/.test(url.protocol) ? url.toString() : null;
}

export async function checkPodcastFeed(raw: string): Promise<{ error: string } | { title: string; image: string | null; dates: number[] }> {
  const me = await access("edit");
  const url = feedUrl(raw);
  if (!me || !url) return me ? BAD_URL : { error: DENIED };
  const feed = (await locked(me.channel.id, "rss")) ?? (await readFeed(me.channel.id, url));
  return "error" in feed ? feed : { title: feed.title, image: feed.image, dates: feed.episodes.map((e) => e.published) };
}

export async function submitPodcastFeed(raw: string, since: number, paid: boolean): Promise<{ error: string } | { title: string; episodes: number }> {
  const me = await access("edit");
  const url = feedUrl(raw);
  if (!me || !url) return me ? BAD_URL : { error: DENIED };
  const result = (await locked(me.channel.id, "rss")) ?? (await submitFeed(me.channel.id, me.ownerId, url, { since: Number(since) || 0, paid: Boolean(paid) }));
  if (!("error" in result)) refresh();
  return result;
}

export async function publishPodcast(id: string) {
  const me = await access("edit");
  if (!me || !(await publishFeed(me.channel.id, me.ownerId, id))) return false;
  refresh();
  return true;
}

export async function disconnectPodcast(id: string) {
  const me = await access("edit");
  if (!me) return false;
  await disconnectFeed(me.channel.id, id);
  refresh();
  return true;
}

export async function reuploadPodcastEpisode(videoId: string): Promise<{ error?: string }> {
  const me = await access("edit");
  if (!me) return { error: DENIED };
  const result = await reuploadEpisode(me.channel.id, videoId);
  refresh();
  return result;
}
