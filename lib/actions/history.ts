"use server";

import { deleteComment } from "../comments";
import {
  type ActivityKind,
  chatActivity,
  clearHistory,
  commentActivity,
  deleteYoutubeActivity,
  historyPage,
  pauseHistory,
  pauseSearchHistory,
  postActivity,
  removeChatMessage,
  removeFromHistory,
  removeVote,
  youtubeActivity,
} from "../history";
import { removeSearch } from "../search";
import { viewer } from "../session";
import { reactToPost } from "./posts";

async function signedIn() {
  const user = await viewer();
  if (!user) throw new Error("Sign in first");
  return user;
}

async function me() {
  return (await signedIn()).id;
}

export async function loadHistory(query: string, type: string, before: number) {
  return historyPage(await me(), { query: String(query).slice(0, 200), type: String(type), before: Number(before) || null, now: Date.now() });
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

export async function loadActivity(kind: ActivityKind, query: string, before: number) {
  const user = await signedIn();
  const opts = { before: Number(before) || null, now: Date.now() };
  if (kind === "youtube") return youtubeActivity(user.id, { ...opts, query: String(query).slice(0, 200) });
  if (kind === "posts") return postActivity(user.id, opts);
  if (!user.channel) return { items: [], next: null };
  return kind === "comments" ? commentActivity(user.channel.id, opts) : chatActivity(user.channel.id, opts);
}

export async function deleteActivity(id: string) {
  const user = await signedIn();
  const [kind] = String(id).split(":", 1);
  const key = String(id).slice(kind.length + 1);
  if (kind === "w") await removeFromHistory(user.id, key);
  else if (kind === "s") await removeSearch(user.id, key);
  else if (kind === "c") await deleteComment({ userId: user.id, channelId: null }, key);
  else if (kind === "l") await removeChatMessage(user.id, key);
  else if (kind === "r") await reactToPost(key, 0);
  else if (kind === "v") await removeVote(user.id, key);
}

export async function deleteActivityRange(from: number, to: number) {
  await deleteYoutubeActivity(await me(), Number(from) || 0, Number(to) || Number.MAX_SAFE_INTEGER);
}

export async function setYouTubeHistory(watch: boolean, search: boolean) {
  const id = await me();
  await Promise.all([pauseHistory(id, watch !== true), pauseSearchHistory(id, search !== true)]);
}
