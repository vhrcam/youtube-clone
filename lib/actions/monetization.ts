"use server";

import { access } from "../access";
import { placeBreaks, suggestBreaks } from "../adBreaks";
import { RATINGS, type VideoAds } from "../adTypes";
import { run } from "../db";

async function mine(id: string) {
  const me = await access("edit");
  if (!me) return null;
  const { rows } = await run("select v.id, v.duration, v.status from videos v join channels c on c.id = v.channel_id where v.id = ? and c.id = ? and c.partner = 'partner' and coalesce(c.watch_terms_at, c.shorts_terms_at) is not null", [id, me.channel.id]);
  return rows[0] ?? null;
}

export async function saveVideoAds(id: string, ads: VideoAds): Promise<{ error?: string }> {
  const video = await mine(id);
  if (!video) return { error: "Accept an ads module in Earn to turn on ads" };
  const rating = ads.rating && RATINGS.map(([key]) => key as string).filter((key) => ads.rating?.includes(key));
  const end = Number(video.duration) - 1;
  const clean = (list: number[]) => [...new Set(list.map((t) => Math.round(t * 100) / 100))].filter((t) => t >= 1 && t <= end).sort((a, b) => a - b).slice(0, 200);
  const breaks = { auto: ads.auto, at: ads.auto ? clean(ads.slots) : [], manual: clean(ads.manual) };
  await run("update videos set ads_on = ?, ad_rating = ?, ad_breaks = ? where id = ?", [ads.on ? 1 : 0, rating && JSON.stringify(rating), JSON.stringify(breaks), id]);
  if (ads.auto && !breaks.at.length && video.status === "ready") await placeBreaks(id);
  return {};
}

export async function breakHints(id: string) {
  return (await mine(id)) ? suggestBreaks(id) : { at: [], pauses: [] };
}

