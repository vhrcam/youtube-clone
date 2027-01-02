"use server";

import { textError } from "@/components/playlist/labels";
import { pickerLink, pickerSearch, pickerUploads } from "../picker";
import {
  addAllToPlaylist,
  addToPlaylist,
  createPlaylist,
  deletePlaylist,
  isSaved,
  joinPlaylist,
  moveEntry,
  PLAYLIST_SORTS,
  removeCollaborator,
  removeEntry,
  removeFromPlaylist,
  removeWatched,
  restoreEntry,
  savePlaylist,
  saveOptions,
  setCollabOpen,
  setCollaborate,
  sortPlaylist,
  thumbColor,
  updatePlaylist,
  VISIBILITIES,
  voteEntry,
  VOTING_OPTIONS,
  watchLaterId,
  type PlaylistPatch,
  type PlaylistSort,
  type Visibility,
} from "../playlists";
import { viewer } from "../session";
import { getVideo } from "../videos";

async function me() {
  const user = await viewer();
  if (!user) throw new Error("Sign in first");
  return user;
}

async function playable(videoId: string, userId: string, adding = true) {
  const video = await getVideo(videoId, userId);
  if (adding && video?.madeForKids) return "kids" as const;
  return video?.status === "ready";
}

export async function loadSaveOptions(videoId: string) {
  const user = await viewer();
  if (!user) return null;
  return (await playable(videoId, user.id)) === "kids" ? ("kids" as const) : saveOptions(user, videoId);
}

export async function setSaved(videoId: string, playlistId: string, on: boolean) {
  const user = await me();
  if ((await playable(videoId, user.id, on)) !== true) return null;
  const title = on ? await addToPlaylist(user, playlistId, videoId) : await removeFromPlaylist(user, playlistId, videoId);
  return title === null ? null : { title, saved: await isSaved(user, videoId) };
}

export async function setWatchLater(videoId: string, on: boolean) {
  const user = await viewer();
  if (!user) return null;
  const ok = await playable(videoId, user.id, on);
  if (ok !== true) return ok || null;
  const id = await watchLaterId(user.id);
  if (on) await addToPlaylist(user, id, videoId);
  else await removeFromPlaylist(user, id, videoId);
  return { saved: await isSaved(user, videoId) };
}

export async function createPlaylistWith(videoId: string, title: string, visibility: Visibility) {
  const user = await me();
  const name = title.trim().slice(0, 150);
  if (!name || textError("title", name) || !VISIBILITIES.includes(visibility)) return null;
  if (visibility === "public" && !user.channel) return { needsChannel: true as const };
  const id = await createPlaylist(user.ownerId, name, visibility);
  if ((await playable(videoId, user.id)) === true) await addToPlaylist(user, id, videoId);
  return { id, title: name, saved: await isSaved(user, videoId) };
}

export async function pickVideos(tab: "search" | "url" | "uploads", query: string) {
  const { id, channel } = await me();
  if (tab === "uploads") return channel ? pickerUploads(channel.id) : [];
  return (tab === "url" ? pickerLink : pickerSearch)(String(query).slice(0, 500), id);
}

export async function addVideos(id: string, videoIds: string[]) {
  return addAllToPlaylist(await me(), String(id), videoIds.slice(0, 200));
}

export async function removePlaylistEntry(list: string, videoId: string) {
  const title = await removeEntry(await me(), String(list), String(videoId));
  return title === null ? null : { title };
}

export async function restorePlaylistEntry(list: string, videoId: string) {
  return restoreEntry(await me(), String(list), String(videoId));
}

export async function movePlaylistEntry(list: string, videoId: string, before: string | null) {
  return moveEntry(await me(), list, videoId, before);
}

export async function setPlaylistSort(list: string, sort: PlaylistSort) {
  const user = await me();
  return PLAYLIST_SORTS.includes(sort) && sortPlaylist(user, String(list), sort);
}

export async function votePlaylistEntry(list: string, videoId: string, value: number) {
  return voteEntry(await me(), String(list), String(videoId), value > 0 ? 1 : value < 0 ? -1 : 0);
}

export async function playlistColor(videoId: string | null) {
  return thumbColor(videoId && String(videoId));
}

export async function removeWatchedVideos() {
  return removeWatched((await me()).id);
}

export async function editPlaylist(id: string, patch: PlaylistPatch) {
  const user = await me();
  const clean: PlaylistPatch = {};
  if (typeof patch.title === "string") {
    clean.title = patch.title.trim().slice(0, 150);
    if (!clean.title) return null;
  }
  if (typeof patch.description === "string") clean.description = patch.description.trim().slice(0, 5000);
  if (textError("title", clean.title ?? "") || textError("description", clean.description ?? "")) return null;
  if (patch.visibility !== undefined) {
    if (!VISIBILITIES.includes(patch.visibility)) return null;
    if (patch.visibility === "public" && !user.channel) return { needsChannel: true as const };
    clean.visibility = patch.visibility;
  }
  if (patch.voting !== undefined) {
    if (!VOTING_OPTIONS.includes(patch.voting)) return null;
    clean.voting = patch.voting;
  }
  return (await updatePlaylist(user.ownerId, id, clean)) ? { ok: true as const } : null;
}

export async function removePlaylist(id: string) {
  return deletePlaylist((await me()).ownerId, id);
}

export async function setPlaylistSaved(id: string, on: boolean) {
  const user = await viewer();
  if (!user) return null;
  return (await savePlaylist(user, id, on === true)) ? { saved: on === true } : null;
}

export async function setCollaboration(id: string, on: boolean) {
  return setCollaborate((await me()).ownerId, String(id), on === true);
}

export async function setNewCollaborators(id: string, open: boolean) {
  return setCollabOpen((await me()).ownerId, String(id), open === true);
}

export async function dropCollaborator(id: string, userId: string) {
  return removeCollaborator((await me()).ownerId, String(id), String(userId));
}

export async function joinCollaboration(id: string, token: string) {
  return joinPlaylist(await me(), String(id), String(token));
}
