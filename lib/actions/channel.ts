"use server";

import { randomUUID } from "node:crypto";
import { access, DENIED } from "../access";
import { actAs } from "../auth";
import { type BannerClip, MAX_BANNER, MIN_BANNER } from "../bannerTypes";
import { run } from "../db";
import { cleanHandle, handleProblem } from "../handles";
import { channelId, newId } from "../ids";
import { webAddress } from "../links";
import { saveUpload } from "../media";
import { MAX_PRONOUNS, PRONOUNS } from "../pronouns";
import { viewer, type ChannelRef } from "../session";
import { saveChannelTexts } from "../translations";
import { BANNERABLE } from "../videoBanner";
import { indexVideo } from "../videos";

const HOLD = 14 * 86_400_000;
const MAX_CHANNELS = 100;

async function taken(handle: string, own = "") {
  const { rows } = await run(
    `select 1 from channels where handle = ?1 and id != ?2
     union all select 1 from channel_changes where field = 'handle' and old = ?1 and channel_id != ?2 and created_at > ?3`,
    [handle, own, Date.now() - HOLD],
  );
  return rows.length > 0;
}

async function changedTwice(channelId: string, field: "name" | "handle") {
  const { rows } = await run("select count(*) n from channel_changes where channel_id = ? and field = ? and created_at > ?", [channelId, field, Date.now() - HOLD]);
  return Number(rows[0].n) >= 2;
}

export async function checkHandle(raw: string, fresh = false) {
  const handle = cleanHandle(raw);
  const own = fresh ? undefined : (await viewer())?.channel?.id;
  const problem = handleProblem(handle) ?? ((await taken(handle, own)) ? "This handle isn't available" : null);
  return problem ?? (own && (await changedTwice(own, "handle")) ? "You can change your handle twice within a 14-day period" : null);
}

export async function contactEmail(channelId: string) {
  if (!(await viewer())) return null;
  const { rows } = await run("select contact_email from channels where id = ? and hidden_at is null", [channelId]);
  return (rows[0]?.contact_email as string | null) ?? null;
}

export async function suggestChannel() {
  const me = await viewer();
  if (!me) return null;
  const base = `${me.firstName}${me.lastName}`.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "").slice(0, 24) || "channel";
  let handle = base.length >= 3 ? base : `${base}tube`;
  for (let n = 0; await taken(handle); n++) handle = `${base}-${(Math.floor(Math.random() * 9000) + 1000 + n).toString()}`;
  return { name: me.name, handle };
}

async function addChannelUser(loginId: string, name: string) {
  const id = randomUUID();
  await run(
    `insert into users (id, email, password_hash, first_name, birthday, gender, theme, languages, created_at, brand_of)
     select ?, ?, '', ?, birthday, gender, theme, languages, ?, id from users where id = ?`,
    [id, `${id}@channel.invalid`, name, Date.now(), loginId],
  );
  return id;
}

export async function createChannel(form: FormData, extra = false): Promise<{ error: string } | { channel: ChannelRef }> {
  const me = await viewer();
  if (!me) return { error: "Sign in to create a channel" };
  if (me.channel && !extra) return { channel: me.channel };
  const name = String(form.get("name") ?? "").trim();
  const handle = cleanHandle(String(form.get("handle") ?? ""));
  if (!name) return { error: "Enter a name" };
  if (name.length > 50) return { error: "Name must be 50 characters or fewer" };
  const problem = await checkHandle(handle, extra);
  if (problem) return { error: problem };
  if (extra && Number((await run("select count(*) n from users where brand_of = ?", [me.loginId])).rows[0].n) >= MAX_CHANNELS) return { error: `You can have up to ${MAX_CHANNELS} channels` };
  const owner = extra ? await addChannelUser(me.loginId, name) : me.id;
  const file = form.get("avatar");
  const avatar = file instanceof File && file.size ? await saveUpload(file, owner, { width: 800, height: 800, cover: true }) : null;
  const id = channelId();
  await run("insert into channels (id, user_id, handle, name, avatar_id, created_at) values (?, ?, ?, ?, ?, ?)", [id, owner, handle, name, avatar?.id ?? null, Date.now()]);
  if (extra) {
    const now = Date.now();
    await run("insert into channel_members (id, channel_id, email, user_id, role, created_at, accepted_at) values (?, ?, ?, ?, 'owner', ?, ?)", [newId(), id, me.email, me.loginId, now, now]);
    await actAs(id);
  }
  return { channel: { id, handle, name, avatar: avatar?.url ?? null, verified: false } };
}

export async function updateChannel(form: FormData): Promise<{ error: string } | { ok: true }> {
  const me = await access("edit");
  if (!me) return { error: DENIED };
  const name = String(form.get("name") ?? "").trim();
  const handle = cleanHandle(String(form.get("handle") ?? ""));
  const description = String(form.get("description") ?? "").slice(0, 1000);
  const email = String(form.get("email") ?? "").trim();
  const links = (JSON.parse(String(form.get("links") ?? "[]")) as { title: string; url: string }[])
    .slice(0, 14)
    .map((l) => ({ title: String(l.title).trim().slice(0, 100), url: webAddress(String(l.url).trim()) }));
  if (!name) return { error: "Enter a channel name" };
  if (name.length > 50) return { error: "Name must be 50 characters or fewer" };
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Enter a valid email address" };
  if (links.some((l) => !l.title || !l.url)) return { error: "Every link needs a title and a valid URL" };
  const renamed = name !== me.channel.name;
  const moved = handle.toLowerCase() !== me.channel.handle.toLowerCase();
  if (renamed && (await changedTwice(me.channel.id, "name"))) return { error: "You can change your channel name twice within a 14-day period" };
  if (moved) {
    const problem = await checkHandle(handle);
    if (problem) return { error: problem };
  }
  const pronouns = [...new Set(String(form.get("pronouns") ?? "").split("/"))].filter((p) => PRONOUNS.includes(p)).slice(0, MAX_PRONOUNS).join("/");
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
  const clip = JSON.parse(String(form.get("banner_video") ?? "null")) as BannerClip | null;
  const [from, to] = clip ? [Math.round(clip.start * 1000), Math.round(clip.end * 1000)] : [null, null];
  if (clip) {
    const { rows } = await run(`select v.duration from videos v where v.id = ? and v.channel_id = ? and ${BANNERABLE}`, [String(clip.id), me.channel.id]);
    const length = to! - from!;
    if (!rows[0] || !(from! >= 0 && to! <= Number(rows[0].duration) * 1000 && length >= MIN_BANNER * 1000 && length <= MAX_BANNER * 1000)) return { error: "Choose another video or segment for your banner" };
  }
  const mode = String(form.get("watermark_mode") ?? "end");
  const start = Math.max(0, Math.floor(Number(form.get("watermark_start")) || 0));
  for (const [field, old, changed] of [
    ["name", me.channel.name, renamed],
    ["handle", me.channel.handle, moved],
  ] as const)
    if (changed) await run("insert into channel_changes (channel_id, field, old, created_at) values (?, ?, ?, ?)", [me.channel.id, field, old, Date.now()]);
  await run(
    `update channels set name = ?, handle = ?, description = ?, links = ?, contact_email = ?, pronouns = ?, pronouns_who = ?, watermark_mode = ?, watermark_start = ?, show_collabs = ?, banner_video = ?, banner_start = ?, banner_end = ?${renamed ? ", verified = 0" : ""}${updates.map(([c]) => `, ${c} = ?`).join("")} where id = ?`,
    [
      name,
      handle,
      description,
      JSON.stringify(links),
      email || null,
      pronouns || null,
      form.get("pronouns_who") === "subscribers" ? "subscribers" : "everyone",
      ["end", "custom", "entire"].includes(mode) ? mode : "end",
      start,
      Number(form.get("show_collabs") === "1"),
      clip && String(clip.id),
      from,
      to,
      ...updates.map(([, v]) => v),
      me.channel.id,
    ],
  );
  await saveChannelTexts(me.channel.id, String(form.get("language") ?? ""), JSON.parse(String(form.get("translations") ?? "[]")));
  if (renamed) {
    const { rows } = await run("select id from videos where channel_id = ?1 union select video_id from video_collaborators where channel_id = ?1 and accepted_at is not null", [me.channel.id]);
    for (const r of rows) await indexVideo(r.id as string);
  }
  return { ok: true };
}
