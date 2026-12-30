"use server";

import { refresh } from "next/cache";
import { run } from "../db";
import { newId } from "../ids";
import { publish } from "../live";
import { mediaUrl } from "../media";
import { BASE_PERKS, channelLevels, membership, membershipsOpen } from "../memberships";
import { addMonths } from "../premium";
import { recordPurchase } from "../purchases";
import { viewer } from "../session";

export async function membershipOffer(channelId: string) {
  const me = await viewer();
  const { rows } = await run("select id, name, handle, avatar_id, banner_id, user_id from channels where id = ? and hidden_at is null", [channelId]);
  const c = rows[0];
  if (!c || !(await membershipsOpen(channelId))) return null;
  const mine = await membership(me?.id, channelId);
  const gifts = me ? (await run("select allow_gifts from users where id = ?", [me.id])).rows[0]?.allow_gifts : 0;
  return {
    channel: { id: channelId, name: c.name as string, handle: c.handle as string, avatar: mediaUrl(c.avatar_id as string | null), banner: mediaUrl(c.banner_id as string | null) },
    levels: await channelLevels(channelId),
    basePerks: BASE_PERKS,
    member: mine ? { levelId: mine.levelId, level: mine.level, since: mine.since, months: mine.months, gifted: Boolean(mine.giftedBy) } : null,
    own: me?.id === c.user_id || me?.channel?.id === channelId,
    signedIn: Boolean(me),
    allowGifts: Boolean(gifts),
  };
}

async function welcome(channelId: string, author: { id: string; handle: string; name: string; avatar: string | null }, level: string) {
  const { rows } = await run("select id from videos where channel_id = ? and live = 'live' order by live_started_at desc limit 1", [channelId]);
  const live = rows[0]?.id as string | undefined;
  if (!live) return;
  const message = { id: newId(), text: `Welcome to ${level}!`, createdAt: Date.now(), author, kind: "member" as const };
  await run("insert into live_chat (id, video_id, channel_id, text, created_at, kind) values (?, ?, ?, ?, ?, 'member')", [message.id, live, author.id, message.text, message.createdAt]);
  publish(`live:${live}`, "chat", message);
}

export async function joinChannel(channelId: string, levelId: string): Promise<{ error: string } | { ok: true; level: string }> {
  const me = await viewer();
  if (!me) return { error: "Sign in to join this channel" };
  const offer = await membershipOffer(channelId);
  if (!offer) return { error: "Memberships aren't available for this channel" };
  if (offer.own) return { error: "You can't join your own channel" };
  const level = offer.levels.find((l) => l.id === levelId);
  if (!level) return { error: "This level isn't available" };
  const now = Date.now();
  if (offer.member) {
    if (offer.member.levelId === levelId && !offer.member.gifted) return { error: `You're already a member at ${level.name}` };
    await run(
      "update memberships set level_id = ?, cancelled_at = null, renews_at = case when gifted_by is null then renews_at else ? end, gifted_by = null, updated_at = ? where user_id = ? and channel_id = ?",
      [levelId, addMonths(now, 1), now, me.id, channelId],
    );
  } else {
    await run(
      `insert into memberships (user_id, channel_id, level_id, started_at, renews_at, cancelled_at) values (?, ?, ?, ?, ?, null)
       on conflict (user_id, channel_id) do update set level_id = excluded.level_id, started_at = excluded.started_at, renews_at = excluded.renews_at, cancelled_at = null`,
      [me.id, channelId, levelId, now, addMonths(now, 1)],
    );
    if (me.channel) await welcome(channelId, me.channel, level.name);
  }
  await recordPurchase({ userId: me.id, kind: "membership", item: `${offer.channel.name} membership: ${level.name}`, amount: level.price, channelId });
  refresh();
  return { ok: true, level: level.name };
}

export async function setMembershipRenewal(channelId: string, renews: boolean) {
  const me = await viewer();
  if (!me) return { error: "Sign in to continue" };
  await run("update memberships set cancelled_at = ? where user_id = ? and channel_id = ? and renews_at > ? and gifted_by is null", [renews ? null : Date.now(), me.id, channelId, Date.now()]);
  refresh();
  return { ok: true as const };
}

export async function setAllowGifts(on: boolean) {
  const me = await viewer();
  if (!me) return { error: "Sign in to continue" };
  await run("update users set allow_gifts = ? where id = ?", [on ? 1 : 0, me.id]);
  return { ok: true as const };
}
