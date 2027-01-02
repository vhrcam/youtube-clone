"use server";

import { refresh } from "next/cache";
import { textError } from "@/components/playlist/labels";
import { access, DENIED } from "../access";
import { run } from "../db";
import { isLanguage } from "../languages";
import { saveUpload } from "../media";
import { pickerUploads } from "../picker";
import {
  addAllToPlaylist,
  createPlaylist,
  deletePlaylist,
  moveEntry,
  PLAYLIST_SORTS,
  type PlaylistFormat,
  type PlaylistPatch,
  removeEntry,
  restoreEntry,
  updatePlaylist,
  VISIBILITIES,
} from "../playlists";
import { studioPlaylist } from "../studioPlaylists";

async function read(form: FormData, ownerId: string): Promise<{ error: string } | { patch: PlaylistPatch }> {
  const d = JSON.parse(String(form.get("details"))) as PlaylistPatch;
  const patch: PlaylistPatch = {};
  if (d.title !== undefined) patch.title = String(d.title).trim().slice(0, 150);
  if (d.description !== undefined) patch.description = String(d.description).trim().slice(0, 5000);
  const error = patch.title === "" ? "Your playlist needs a title" : (textError("title", patch.title ?? "") ?? textError("description", patch.description ?? ""));
  if (error) return { error };
  if (d.visibility && VISIBILITIES.includes(d.visibility)) patch.visibility = d.visibility;
  if (d.sort && PLAYLIST_SORTS.includes(d.sort)) patch.sort = d.sort;
  if (d.language && isLanguage(d.language)) patch.language = d.language;
  if (d.format === "podcast" || d.format === "course") patch.format = d.format;
  const file = form.get("image");
  if (file instanceof File && file.size) patch.image_id = (await saveUpload(file, ownerId, { width: 1280, height: 1280, cover: true })).id;
  return { patch };
}

async function courseError(channelId: string, videos: string[]) {
  const { rows } = await run("select max(channel_id != ?) others, max(age_restricted) adult from videos where id in (select value from json_each(?))", [channelId, JSON.stringify(videos)]);
  return Number(rows[0].others) ? "Courses can't include videos from other channels" : Number(rows[0].adult) ? "Courses can't include age-restricted videos" : null;
}

export async function createStudioPlaylist(form: FormData) {
  const me = await access("edit");
  if (!me) return { error: DENIED };
  const result = await read(form, me.ownerId);
  if ("error" in result) return result;
  const { title = "", description, visibility = "private", ...rest } = result.patch;
  const id = await createPlaylist(me.ownerId, title, visibility, description);
  await updatePlaylist(me.ownerId, id, rest);
  const videos = JSON.parse(String(form.get("videos") ?? "[]")) as string[];
  if (videos.length) await addAllToPlaylist(me, id, videos.slice(0, 200));
  refresh();
  return { id };
}

export async function saveStudioPlaylist(id: string, form: FormData) {
  const me = await access("edit");
  const playlist = me && (await studioPlaylist(id));
  if (!playlist) return { error: DENIED };
  const result = await read(form, me.ownerId);
  if ("error" in result) return result;
  const { patch } = result;
  if ((patch.format ?? playlist.format) === "podcast" && !playlist.image && !patch.image_id) return { error: "Add a square podcast thumbnail" };
  await updatePlaylist(me.ownerId, id, patch);
  refresh();
  return { id };
}

export async function setPlaylistFormat(id: string, format: Exclude<PlaylistFormat, "podcast"> | null) {
  const me = await access("edit");
  if (!me) return { error: DENIED };
  if (format) {
    const { rows } = await run("select video_id from playlist_items where playlist_id = ?", [id]);
    const error = await courseError(me.channel.id, rows.map((r) => r.video_id as string));
    if (error) return { error };
  }
  await updatePlaylist(me.ownerId, id, { format });
  refresh();
  return { id };
}

export async function deleteStudioPlaylist(id: string) {
  const me = await access("edit");
  if (!me) return { error: DENIED };
  await deletePlaylist(me.ownerId, id);
  refresh();
  return { id };
}

export async function studioUploads() {
  const me = await access("view");
  return me ? (await pickerUploads(me.channel.id)).map(({ id, title, thumbnail, duration, views }) => ({ id, title, thumbnail, duration, views })) : [];
}

export async function addStudioVideos(id: string, videos: string[]) {
  const me = await access("edit");
  const playlist = me && (await studioPlaylist(id));
  if (!playlist) return { error: DENIED };
  const error = playlist.format === "course" && (await courseError(me.channel.id, videos));
  if (error) return { error };
  await addAllToPlaylist(me, id, videos.slice(0, 200));
  refresh();
  return { id };
}

export async function removeStudioVideo(id: string, videoId: string) {
  const me = await access("edit");
  if (!me || (await removeEntry(me, id, videoId)) === null) return false;
  refresh();
  return true;
}

export async function restoreStudioVideo(id: string, videoId: string) {
  const me = await access("edit");
  if (!me || !(await restoreEntry(me, id, videoId))) return false;
  refresh();
  return true;
}

export async function moveStudioVideo(id: string, videoId: string, before: string | null) {
  const me = await access("edit");
  return Boolean(me) && moveEntry(me!, id, videoId, before);
}
