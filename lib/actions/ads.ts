"use server";

import { adInfo, adVideoId, setAdPreference } from "../ads";
import { run } from "../db";
import { viewer } from "../session";

export async function loadAdInfo(id: string) {
  const [info, videoId] = await Promise.all([adInfo(id), adVideoId(id)]);
  return info && { ...info, videoId: videoId ?? null };
}

export async function saveAdPreference(id: string, value: "like" | "block" | null) {
  await setAdPreference(id, value === "like" || value === "block" ? value : null);
}

export async function setPersonalizedAds(on: boolean) {
  const me = await viewer();
  if (me) await run("update users set ads_personalized = ? where id = ?", [on ? 1 : 0, me.id]);
}
