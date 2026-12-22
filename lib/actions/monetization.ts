"use server";

import { placeBreaks, suggestBreaks, type VideoAds } from "../adBreaks";
import { RATINGS } from "../adTypes";
import { run } from "../db";
import { viewer } from "../session";

async function mine(id: string) {
  const me = await viewer();
  if (!me?.channel) return null;
  const { rows } = await run("select v.id, v.duration, v.status from videos v join channels c on c.id = v.channel_id where v.id = ? and c.id = ? and c.partner = 'partner'", [id, me.channel.id]);
  return rows[0] ?? null;
}

export async function saveVideoAds(id: string, ads: VideoAds): Promise<{ error?: string }> {
  const video = await mine(id);
  if (!video) return { error: "Only channels in the YouTube Partner Program can turn on ads" };
  const rating = ads.rating && RATINGS.map(([key]) => key as string).filter((key) => ads.rating?.includes(key));
  await run("update videos set ads_on = ?, ad_rating = ? where id = ?", [ads.on ? 1 : 0, rating && JSON.stringify(rating), id]);
  const ready = video.status === "ready";
  if (ads.auto && ready) await placeBreaks(id);
  else {
    const end = ready ? Number(video.duration) - 1 : Infinity;
    const at = [...new Set(ads.breaks.map((t) => Math.round(t * 10) / 10))].filter((t) => t >= 1 && t <= end).sort((a, b) => a - b).slice(0, 200);
    await run("update videos set ad_breaks = ? where id = ?", [ads.auto ? null : JSON.stringify({ auto: false, at }), id]);
  }
  return {};
}

export async function breakHints(id: string) {
  return (await mine(id)) ? suggestBreaks(id) : { at: [], pauses: [] };
}

export async function bulkAds(ids: string[], on: boolean) {
  for (const id of ids.slice(0, 200)) if (await mine(id)) await run("update videos set ads_on = ? where id = ?", [on ? 1 : 0, id]);
}
