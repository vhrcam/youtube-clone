"use server";

import { rm } from "node:fs/promises";
import { access, DENIED } from "../access";
import { addStreamKey, bindEncoder, closePreview, createBroadcast, discardBroadcast, finishBroadcast, resetStreamKey, saveStream, startBroadcast, streamKeys } from "../broadcast";
import { CATEGORIES } from "../categories";
import { run } from "../db";
import { locked } from "../features";
import { connected } from "../ingest";
import { publish } from "../live";
import { currentStream, lastStream, liveStats, roomStream } from "../liveroom";
import { setChatSettings, SLOW_OPTIONS } from "../livestream";
import { videoDir } from "../media";
import { membershipsOpen } from "../memberships";
import { redirectTargets } from "../redirects";
import type { Ability } from "../roles";
import { LATENCIES, type StreamForm, type StreamSettings, type StreamVisibility } from "../streamTypes";
import { indexVideo } from "../videos";

async function mine(id: string, ability: Ability = "edit") {
  const me = await access(ability);
  const stream = me && (await roomStream(me.channel.id, id));
  if (!me || !stream) throw new Error("Stream not found");
  return { channelId: me.channel.id, stream };
}

async function choices(channelId: string, id: string) {
  const { rows } = await run("select user_id from channels where id = ?", [channelId]);
  return redirectTargets(channelId, rows[0].user_id as string, id);
}

export async function redirectChoices(id = "") {
  const me = await access("edit");
  return me ? choices(me.channel.id, String(id)) : [];
}

async function check(channelId: string, form: StreamForm, id = ""): Promise<StreamForm | { error: string }> {
  const title = String(form.title ?? "").trim().slice(0, 100);
  if (!title) return { error: "Add a title for your stream" };
  const at = form.at == null ? null : Number(form.at);
  if (at !== null && (!Number.isFinite(at) || at < Date.now() + 60_000)) return { error: "Pick a time in the future" };
  if (at !== null && at > Date.now() + 365 * 86_400_000) return { error: "Pick a time within the next year" };
  const members = form.visibility === "members" && (await membershipsOpen(channelId));
  const visibilities: StreamVisibility[] = ["public", "unlisted", "private", ...(members ? (["members"] as const) : [])];
  return {
    title,
    description: String(form.description ?? "").slice(0, 5000),
    category: CATEGORIES.includes(form.category) ? form.category : "People & Blogs",
    visibility: visibilities.includes(form.visibility) ? form.visibility : "private",
    at,
    who: form.who === "subscribers" || form.who === "members" ? form.who : "anyone",
    slow: SLOW_OPTIONS.includes(form.slow) ? form.slow : 0,
    reactions: form.reactions !== false,
    redirect: (await choices(channelId, id)).find((t) => t.id === form.redirect)?.id ?? null,
  };
}

const saveChat = (id: string, form: StreamForm) =>
  setChatSettings(id, { slow: form.slow, subscribersOnly: form.who === "subscribers", membersOnly: form.who === "members", reactions: form.reactions });

export async function createStream(source: StreamSettings["source"], input: StreamForm): Promise<{ id: string } | { error: string }> {
  const me = await access("edit");
  if (!me) return { error: DENIED };
  const form = (await locked(me.channel.id, "live")) ?? (await check(me.channel.id, input));
  if ("error" in form) return form;
  const webcam = source === "webcam";
  const id = await createBroadcast(me.channel.id, { ...form, settings: { source: webcam ? "webcam" : "encoder", latency: webcam ? "low" : "normal", autoStart: webcam || !form.at, autoStop: webcam || !form.at, redirect: form.redirect } });
  await saveChat(id, form);
  return { id };
}

export async function reuseStream(source: StreamSettings["source"]) {
  const me = await access("edit");
  if (!me || (await locked(me.channel.id, "live"))) return null;
  const [current, last] = await Promise.all([currentStream(me.channel.id, source), lastStream(me.channel.id, source)]);
  if (current || !last) return current?.id ?? null;
  const id = await createBroadcast(me.channel.id, { ...last, at: null, settings: { ...last.settings, redirect: null } });
  await saveChat(id, last);
  return id;
}

export async function editStream(id: string, input: StreamForm): Promise<{ ok: true } | { error: string }> {
  const { channelId, stream } = await mine(id);
  const form = await check(channelId, stream.at && stream.live === "upcoming" ? input : { ...input, at: null }, id);
  if ("error" in form) return form;
  const now = Date.now();
  const listed = (form.visibility === "public" || form.visibility === "members") && (stream.live !== "upcoming" || form.at !== null);
  await run(
    `update videos set title = ?, description = ?, category = ?, visibility = ?, member_levels = case when ? then member_levels end, live_scheduled_at = coalesce(?, live_scheduled_at),
       published_at = case when ? then coalesce(published_at, ?) else published_at end, updated_at = ? where id = ?`,
    [form.title, form.description, form.category, form.visibility, form.visibility === "members" ? 1 : 0, form.at, listed ? 1 : 0, now, now, id],
  );
  await saveChat(id, form);
  await saveStream(id, { redirect: form.redirect });
  await indexVideo(id);
  return { ok: true };
}

export async function changeStream(id: string, patch: Partial<StreamSettings>) {
  const { channelId, stream } = await mine(id);
  const next: Partial<StreamSettings> = {};
  for (const key of ["dvr", "autoStart", "autoStop", "unlist"] as const) if (typeof patch[key] === "boolean") next[key] = patch[key];
  if (stream.live === "upcoming") {
    if (patch.latency && patch.latency in LATENCIES) next.latency = patch.latency;
    if (patch.key && (await streamKeys(channelId)).some((k) => k.id === patch.key)) next.key = patch.key;
  }
  const settings = (await saveStream(id, next)) ?? stream.settings;
  if (next.latency || next.key) {
    await closePreview(id);
    bindEncoder(id, settings);
  }
  return settings;
}

export async function openStream(id: string) {
  const { stream } = await mine(id);
  if (stream.live === "upcoming") bindEncoder(id, stream.settings);
}

export async function startStreamNow(id: string): Promise<{ ok: true } | { error: string }> {
  await mine(id);
  if (!connected(id)) return { error: "Connect your encoder to go live" };
  return (await startBroadcast(id)) ? { ok: true } : { error: "This stream already started" };
}

export async function endStreamNow(id: string) {
  await mine(id);
  await finishBroadcast(id);
}

export async function removeStream(id: string): Promise<{ ok: true } | { error: string }> {
  const { stream } = await mine(id);
  if (!(await access("manage"))) return { error: DENIED };
  if (stream.live === "live") return { error: "End the stream before you delete it" };
  await discardBroadcast(id);
  await run("delete from videos_fts where id = ?", [id]);
  await run("delete from videos where id = ?", [id]);
  await rm(videoDir(id), { recursive: true, force: true });
  publish(`live:${id}`, "deleted", {});
  return { ok: true };
}

export async function newStreamKey(name: string) {
  const me = await access("edit");
  if (!me) throw new Error(DENIED);
  return addStreamKey(me.channel.id, name.trim().slice(0, 100) || "Stream key");
}

export async function replaceStreamKey(id: string) {
  const me = await access("manage");
  return me && resetStreamKey(me.channel.id, id);
}

export async function streamStats(id: string) {
  await mine(id, "view");
  return liveStats(id);
}
