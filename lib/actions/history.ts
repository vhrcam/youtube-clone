"use server";

import { clearHistory, historyPage, pauseHistory, removeFromHistory } from "../history";
import { viewer } from "../session";

async function me() {
  const user = await viewer();
  if (!user) throw new Error("Sign in first");
  return user.id;
}

export async function loadHistory(query: string, before: number) {
  return historyPage(await me(), { query: String(query).slice(0, 200), before: Number(before) || null, now: Date.now() });
}

export async function removeHistoryItem(videoId: string) {
  await removeFromHistory(await me(), String(videoId));
}

export async function clearWatchHistory() {
  await clearHistory(await me());
}

export async function setHistoryPaused(paused: boolean) {
  await pauseHistory(await me(), paused === true);
}
