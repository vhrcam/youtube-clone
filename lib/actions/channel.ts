"use server";

import { access, DENIED } from "../access";
import { run } from "../db";
import { channelId } from "../ids";
import { saveUpload } from "../media";
import { viewer, type ChannelRef } from "../session";
import { indexVideo } from "../videos";

const RESERVED = new Set(["youtube", "studio", "shorts", "watch", "feed", "results", "channel", "playlist", "signin", "signup", "admin", "help"]);

function handleProblem(handle: string) {
  if (handle.length < 3 || handle.length > 30) return "Handle must be between 3 and 30 characters";
  if (!/^[a-z0-9._-]+$/i.test(handle)) return "Handles can only contain letters, numbers, periods (.), hyphens (-) and underscores (_)";
  if (/^[.]|[.]$/.test(handle)) return "Handles can't start or end with a period";
  if (RESERVED.has(handle.toLowerCase())) return "This handle isn't available";
  return null;
}

async function taken(handle: string) {
  const { rows } = await run("select 1 from channels where handle = ? collate nocase", [handle]);
  return rows.length > 0;
}

export async function checkHandle(handle: string) {
  return handleProblem(handle) ?? ((await taken(handle)) ? "This handle isn't available" : null);
}

export async function suggestChannel() {
  const me = await viewer();
  if (!me) return null;
  const base = `${me.firstName}${me.lastName}`.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "").slice(0, 24) || "channel";
  let handle = base.length >= 3 ? base : `${base}tube`;
  for (let n = 0; await taken(handle); n++) handle = `${base}-${(Math.floor(Math.random() * 9000) + 1000 + n).toString()}`;
  return { name: me.name, handle };
}

export async function createChannel(form: FormData): Promise<{ error: string } | { channel: ChannelRef }> {
  const me = await viewer();
  if (!me) return { error: "Sign in to create a channel" };
  if (me.channel) return { channel: me.channel };
  const name = String(form.get("name") ?? "").trim();
  const handle = String(form.get("handle") ?? "").trim().replace(/^@/, "");
  if (!name) return { error: "Enter a name" };
  if (name.length > 50) return { error: "Name must be 50 characters or fewer" };
  const problem = await checkHandle(handle);
  if (problem) return { error: problem };
  const file = form.get("avatar");
  const avatar = file instanceof File && file.size ? await saveUpload(file, me.id, { width: 800, height: 800, cover: true }) : null;
  const id = channelId();
  await run("insert into channels (id, user_id, handle, name, avatar_id, created_at) values (?, ?, ?, ?, ?, ?)", [id, me.id, handle, name, avatar?.id ?? null, Date.now()]);
  return { channel: { id, handle, name, avatar: avatar?.url ?? null, verified: false } };
}

export async function updateChannel(form: FormData): Promise<{ error: string } | { ok: true }> {
  const me = await access("edit");
  if (!me) return { error: DENIED };
  const name = String(form.get("name") ?? "").trim();
  const handle = String(form.get("handle") ?? "").trim().replace(/^@/, "");
  const description = String(form.get("description") ?? "").slice(0, 1000);
  const email = String(form.get("email") ?? "").trim();
  const links = (JSON.parse(String(form.get("links") ?? "[]")) as { title: string; url: string }[])
    .map((l) => ({ title: String(l.title).trim().slice(0, 100), url: String(l.url).trim() }))
    .filter((l) => l.title && /^https?:\/\/\S+$/i.test(l.url))
    .slice(0, 14);
  if (!name) return { error: "Enter a channel name" };
  if (name.length > 50) return { error: "Name must be 50 characters or fewer" };
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Enter a valid email address" };
  if (handle.toLowerCase() !== me.channel.handle.toLowerCase()) {
    const problem = await checkHandle(handle);
    if (problem) return { error: problem };
  }
  const updates: [string, string | null][] = [];
  for (const [field, column, fit] of [
    ["avatar", "avatar_id", { width: 800, height: 800, cover: true }],
    ["banner", "banner_id", { width: 2560, height: 1440, cover: true }],
    ["watermark", "watermark_id", { width: 150, height: 150, alpha: true }],
  ] as const) {
    const file = form.get(field);
    if (file instanceof File && file.size) {
      if (file.size > 6 * 1024 * 1024) return { error: "Images can be up to 6 MB" };
      if (field === "watermark" && file.size > 1024 * 1024) return { error: "Watermarks can be up to 1 MB" };
      updates.push([column, (await saveUpload(file, me.ownerId, fit)).id]);
    } else if (form.get(`remove_${field}`) === "1") updates.push([column, null]);
  }
  const mode = String(form.get("watermark_mode") ?? "end");
  const start = Math.max(0, Math.floor(Number(form.get("watermark_start")) || 0));
  const collabs = form.get("show_collabs");
  await run(
    `update channels set name = ?, handle = ?, description = ?, links = ?, contact_email = ?, watermark_mode = ?, watermark_start = ?, show_collabs = coalesce(?, show_collabs)${updates.map(([c]) => `, ${c} = ?`).join("")} where id = ?`,
    [name, handle, description, JSON.stringify(links), email || null, ["end", "custom", "entire"].includes(mode) ? mode : "end", start, collabs == null ? null : Number(collabs === "1"), ...updates.map(([, v]) => v), me.channel.id],
  );
  if (name !== me.channel.name) {
    const { rows } = await run("select id from videos where channel_id = ?1 union select video_id from video_collaborators where channel_id = ?1 and accepted_at is not null", [me.channel.id]);
    for (const r of rows) await indexVideo(r.id as string);
  }
  return { ok: true };
}
