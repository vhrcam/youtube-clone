"use server";

import { run } from "../db";
import { channelId } from "../ids";
import { saveUpload } from "../media";
import { viewer, type ChannelRef } from "../session";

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
