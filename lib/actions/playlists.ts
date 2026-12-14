"use server";

import { addToPlaylist, createPlaylist, isSaved, removeFromPlaylist, saveOptions, VISIBILITIES, watchLaterId, type Visibility } from "../playlists";
import { viewer } from "../session";
import { getVideo } from "../videos";

async function me() {
  const user = await viewer();
  if (!user) throw new Error("Sign in first");
  return user;
}

async function playable(videoId: string, userId: string) {
  const video = await getVideo(videoId, userId);
  return video?.status === "ready";
}

export async function loadSaveOptions(videoId: string) {
  const user = await viewer();
  return user ? saveOptions(user.id, videoId) : null;
}

export async function setSaved(videoId: string, playlistId: string, on: boolean) {
  const { id: userId } = await me();
  if (!(await playable(videoId, userId))) return null;
  const title = on ? await addToPlaylist(userId, playlistId, videoId) : await removeFromPlaylist(userId, playlistId, videoId);
  return title === null ? null : { title, saved: await isSaved(userId, videoId) };
}

export async function setWatchLater(videoId: string, on: boolean) {
  const user = await viewer();
  if (!user || !(await playable(videoId, user.id))) return null;
  const id = await watchLaterId(user.id);
  if (on) await addToPlaylist(user.id, id, videoId);
  else await removeFromPlaylist(user.id, id, videoId);
  return { saved: await isSaved(user.id, videoId) };
}

export async function createPlaylistWith(videoId: string, title: string, visibility: Visibility) {
  const user = await me();
  const name = title.trim().slice(0, 150);
  if (!name || !VISIBILITIES.includes(visibility)) return null;
  if (visibility === "public" && !user.channel) return { needsChannel: true as const };
  const id = await createPlaylist(user.id, name, visibility);
  if (await playable(videoId, user.id)) await addToPlaylist(user.id, id, videoId);
  return { id, title: name, saved: await isSaved(user.id, videoId) };
}
