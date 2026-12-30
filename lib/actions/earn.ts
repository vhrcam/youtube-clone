"use server";

import { refresh } from "next/cache";
import { access } from "../access";
import { batch, run } from "../db";
import { newId } from "../ids";
import { saveImage } from "../media";
import { channelMembers, emojiSlots, TENURES } from "../memberships";
import { LEVEL_PRICES } from "../supers";

async function partner() {
  const me = await access("edit");
  if (!me) return null;
  const { rows } = await run("select partner from channels where id = ?", [me.channel.id]);
  return rows[0]?.partner === "partner" ? { userId: me.ownerId, channelId: me.channel.id } : null;
}

const NOT_PARTNER = { error: "Join the YouTube Partner Program to use memberships and Supers" };

export async function setMembershipsOn(on: boolean) {
  const p = await partner();
  if (!p) return NOT_PARTNER;
  if (on) {
    const { rows } = await run("select count(*) n from membership_levels where channel_id = ?", [p.channelId]);
    if (!Number(rows[0].n)) return { error: "Add a level before you turn on memberships" };
    await run("update channels set memberships_on = 1 where id = ?", [p.channelId]);
  } else {
    await batch([
      { sql: "update channels set memberships_on = 0 where id = ?", args: [p.channelId] },
      ...["membership_levels", "member_badges", "channel_emoji"].map((table) => ({ sql: `delete from ${table} where channel_id = ?`, args: [p.channelId] })),
    ]);
  }
  refresh();
  return { ok: true as const };
}

export async function saveLevel(level: { id?: string; name: string; price: number; perks: string[] }) {
  const p = await partner();
  if (!p) return NOT_PARTNER;
  const name = level.name.trim().slice(0, 30);
  if (!name) return { error: "Give your level a name" };
  if (!LEVEL_PRICES.includes(level.price)) return { error: "Choose a price" };
  const perks = JSON.stringify(level.perks.map((x) => x.trim().slice(0, 100)).filter(Boolean).slice(0, 5));
  if (level.id) {
    await run("update membership_levels set name = ?, price = ?, perks = ? where id = ? and channel_id = ?", [name, level.price, perks, level.id, p.channelId]);
  } else {
    const { rows } = await run("select count(*) n, coalesce(max(position), -1) last from membership_levels where channel_id = ?", [p.channelId]);
    if (Number(rows[0].n) >= 6) return { error: "You can have up to 6 levels" };
    await run("insert into membership_levels (id, channel_id, name, price, perks, position, created_at) values (?, ?, ?, ?, ?, ?, ?)", [
      newId(),
      p.channelId,
      name,
      level.price,
      perks,
      Number(rows[0].last) + 1,
      Date.now(),
    ]);
    if (!Number(rows[0].n)) await run("update channels set memberships_on = 1 where id = ?", [p.channelId]);
  }
  refresh();
  return { ok: true as const };
}

export async function deleteLevel(id: string) {
  const p = await partner();
  if (!p) return NOT_PARTNER;
  const now = Date.now();
  await batch([
    {
      sql: `update purchases set refunded_at = ? where id in (
        select (select p.id from purchases p where p.user_id = m.user_id and p.channel_id = m.channel_id and p.kind = 'membership' order by p.created_at desc limit 1)
        from memberships m where m.level_id = ? and m.channel_id = ? and m.gifted_by is null and (m.cancelled_at is null or m.renews_at > ?))`,
      args: [now, id, p.channelId, now],
    },
    { sql: "delete from membership_levels where id = ? and channel_id = ?", args: [id, p.channelId] },
    { sql: "update channels set memberships_on = 0 where id = ? and not exists (select 1 from membership_levels where channel_id = ?)", args: [p.channelId, p.channelId] },
  ]);
  refresh();
  return { ok: true as const };
}

const imageOf = async (form: FormData) => {
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return null;
  if (file.size > 1024 * 1024) return "big";
  return Buffer.from(await file.arrayBuffer());
};

export async function uploadBadge(months: number, form: FormData) {
  const p = await partner();
  if (!p) return NOT_PARTNER;
  if (!TENURES.includes(months)) return { error: "Unknown badge" };
  const image = await imageOf(form);
  if (image === "big") return { error: "Badges must be under 1 MB" };
  if (!image) return { error: "Choose an image" };
  const media = await saveImage(image, p.userId, { width: 72, height: 72, cover: true, alpha: true }, "badges");
  await run("insert into member_badges (channel_id, months, image_id) values (?, ?, ?) on conflict (channel_id, months) do update set image_id = excluded.image_id", [p.channelId, months, media.id]);
  refresh();
  return { ok: true as const };
}

export async function resetBadge(months: number) {
  const p = await partner();
  if (!p) return NOT_PARTNER;
  await run("delete from member_badges where channel_id = ? and months = ?", [p.channelId, months]);
  refresh();
  return { ok: true as const };
}

export async function addEmoji(form: FormData) {
  const p = await partner();
  if (!p) return NOT_PARTNER;
  const name = String(form.get("name") ?? "").trim().replace(/[^a-z\d]/gi, "").slice(0, 10);
  if (name.length < 3) return { error: "Emoji names must be 3–10 letters or numbers" };
  const image = await imageOf(form);
  if (image === "big") return { error: "Emoji must be under 1 MB" };
  if (!image) return { error: "Choose an image" };
  const { rows } = await run("select count(*) n, sum(name = ?) taken from channel_emoji where channel_id = ?", [name, p.channelId]);
  if (Number(rows[0].taken)) return { error: `You already have :_${name}:` };
  if (Number(rows[0].n) >= emojiSlots((await channelMembers(p.channelId)).length)) return { error: "You've used all your emoji slots. You unlock more as you gain members." };
  const media = await saveImage(image, p.userId, { width: 72, height: 72, cover: true, alpha: true }, "emoji");
  await run("insert into channel_emoji (id, channel_id, name, image_id, created_at) values (?, ?, ?, ?, ?)", [newId(), p.channelId, name, media.id, Date.now()]);
  refresh();
  return { ok: true as const };
}

export async function deleteEmoji(id: string) {
  const p = await partner();
  if (!p) return NOT_PARTNER;
  await run("delete from channel_emoji where id = ? and channel_id = ?", [id, p.channelId]);
  refresh();
  return { ok: true as const };
}

export async function setSupers(s: { chat: boolean; stickers: boolean; thanks: boolean }) {
  const p = await partner();
  if (!p) return NOT_PARTNER;
  await run("update channels set super_chat_on = ?, super_stickers_on = ?, super_thanks_on = ? where id = ?", [s.chat ? 1 : 0, s.stickers ? 1 : 0, s.thanks ? 1 : 0, p.channelId]);
  refresh();
  return { ok: true as const };
}

export async function setRecognition(on: boolean) {
  const p = await partner();
  if (!p) return NOT_PARTNER;
  await run("update channels set recognition_on = ? where id = ?", [on ? 1 : 0, p.channelId]);
  refresh();
  return { ok: true as const };
}

export async function setMilestones(on: boolean) {
  const p = await partner();
  if (!p) return NOT_PARTNER;
  await run("update channels set milestones_on = ? where id = ?", [on ? 1 : 0, p.channelId]);
  refresh();
  return { ok: true as const };
}
