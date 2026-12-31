"use server";

import { refresh } from "next/cache";
import { run } from "../db";
import { newId } from "../ids";
import { publish } from "../live";
import { mediaUrl } from "../media";
import { BASE_PERKS, channelLevels, logMember, membership, membershipsOpen, trialOffered, upgradeCredit } from "../memberships";
import { addMonths, CANCEL_REASONS } from "../premium";
import { recordPurchase } from "../purchases";
import { viewer } from "../session";
import { thumbnailUrl } from "../videos";

export async function membershipOffer(channelId: string) {
  const me = await viewer();
  const { rows } = await run("select id, name, handle, avatar_id, banner_id, user_id from channels where id = ? and hidden_at is null", [channelId]);
  const c = rows[0];
  if (!c || !(await membershipsOpen(channelId))) return null;
  const mine = await membership(me?.id, channelId);
  const gifts = me ? (await run("select allow_gifts from users where id = ?", [me.id])).rows[0]?.allow_gifts : 0;
  const { rows: intro } = await run("select v.id, v.updated_at from channels c join videos v on v.id = c.member_intro where c.id = ? and v.status = 'ready' and v.visibility in ('unlisted', 'public')", [channelId]);
  return {
    channel: { id: channelId, name: c.name as string, handle: c.handle as string, avatar: mediaUrl(c.avatar_id as string | null), banner: mediaUrl(c.banner_id as string | null) },
    levels: await channelLevels(channelId),
    basePerks: BASE_PERKS,
    intro: intro[0] ? { id: intro[0].id as string, poster: thumbnailUrl(intro[0].id as string, intro[0].updated_at) } : null,
    member: mine ? { levelId: mine.levelId, level: mine.level, price: mine.price, gifted: Boolean(mine.giftedBy), next: mine.next, until: mine.renewsAt, credit: upgradeCredit(mine, Date.now()) } : null,
    trialEnds: me && (!mine || mine.giftedBy) && (await trialOffered(channelId, me.id)) ? addMonths(Date.now(), 1) : null,
    own: me?.id === c.user_id || me?.channel?.id === channelId,
    signedIn: Boolean(me),
    allowGifts: Boolean(gifts),
  };
}

async function tellChat(channelId: string, author: { id: string; handle: string; name: string; avatar: string | null }, text: string) {
  const { rows } = await run("select id from videos where channel_id = ? and live = 'live' order by live_started_at desc limit 1", [channelId]);
  const live = rows[0]?.id as string | undefined;
  if (!live) return;
  const message = { id: newId(), text, createdAt: Date.now(), author, kind: "member" as const };
  await run("insert into live_chat (id, video_id, channel_id, text, created_at, kind) values (?, ?, ?, ?, ?, 'member')", [message.id, live, author.id, message.text, message.createdAt]);
  publish(`live:${live}`, "chat", message);
}

export async function joinChannel(channelId: string, levelId: string, videoId?: string): Promise<{ error: string } | { ok: true; level: string; trialEnds?: number }> {
  const me = await viewer();
  if (!me) return { error: "Sign in to join this channel" };
  const offer = await membershipOffer(channelId);
  if (!offer) return { error: "Memberships aren't available for this channel" };
  if (offer.own) return { error: "You can't join your own channel" };
  const level = offer.levels.find((l) => l.id === levelId);
  if (!level) return { error: "This level isn't available" };
  if (offer.member && !offer.member.gifted) return { error: `You're already a member at ${offer.member.level}` };
  const now = Date.now();
  const until = addMonths(now, 1);
  await run(
    `insert into memberships (user_id, channel_id, level_id, started_at, renews_at, trial) values (?, ?, ?, ?, ?, ?)
     on conflict (user_id, channel_id) do update set level_id = excluded.level_id, started_at = case when ? then started_at else excluded.started_at end, renews_at = excluded.renews_at,
       cancelled_at = null, gifted_by = null, next_level_id = null, trial = excluded.trial, updated_at = excluded.started_at`,
    [me.id, channelId, levelId, now, until, offer.trialEnds ? 1 : 0, offer.member ? 1 : 0],
  );
  const { rows: from } = videoId ? await run("select id from videos where id = ? and channel_id = ?", [videoId, channelId]) : { rows: [] };
  await logMember("join", { userId: me.id, channelId, levelId, videoId: from[0]?.id as string | undefined, at: now });
  if (offer.trialEnds) await run("update users set member_trial_used = 1 where id = ?", [me.id]);
  else await recordPurchase({ userId: me.id, kind: "membership", item: `${offer.channel.name} membership: ${level.name}`, amount: level.price, channelId });
  if (!offer.member && me.channel) await tellChat(channelId, me.channel, `Welcome to ${level.name}!`);
  refresh();
  return { ok: true, level: level.name, ...(offer.trialEnds ? { trialEnds: until } : {}) };
}

export async function changeLevel(channelId: string, levelId: string): Promise<{ error: string } | { ok: true; level: string; from: number }> {
  const me = await viewer();
  if (!me) return { error: "Sign in to continue" };
  const mine = await membership(me.id, channelId);
  if (!mine || mine.giftedBy) return { error: "You're not a member of this channel" };
  const level = (await channelLevels(channelId)).find((l) => l.id === levelId);
  if (!level) return { error: "This level isn't available" };
  const now = Date.now();
  const where = "where user_id = ? and channel_id = ?";
  if (level.position > mine.position) {
    const { rows } = await run("select name from channels where id = ?", [channelId]);
    await run(`update memberships set level_id = ?, next_level_id = null, trial = 0, cancelled_at = null, renews_at = ?, updated_at = ? ${where}`, [levelId, addMonths(now, 1), now, me.id, channelId]);
    await recordPurchase({ userId: me.id, kind: "membership", item: `${rows[0].name} membership: ${level.name}`, amount: level.price - upgradeCredit(mine, now), channelId, at: now });
    await logMember("change", { userId: me.id, channelId, levelId, at: now });
    if (me.channel) await tellChat(channelId, me.channel, `Upgraded membership to ${level.name}!`);
  } else {
    await run(`update memberships set next_level_id = ?, cancelled_at = null ${where}`, [level.id === mine.levelId ? null : levelId, me.id, channelId]);
    if (!mine.renews) await logMember("resume", { userId: me.id, channelId, levelId: mine.levelId, at: now });
  }
  refresh();
  return { ok: true, level: level.name, from: level.position > mine.position ? now : mine.renewsAt };
}

export async function setMembershipRenewal(channelId: string, renews: boolean, reason?: string) {
  const me = await viewer();
  if (!me) return { error: "Sign in to continue" };
  const mine = await membership(me.id, channelId);
  if (!mine || mine.giftedBy || mine.renews === renews) return { ok: true as const };
  const now = Date.now();
  await run("update memberships set cancelled_at = ?, next_level_id = null where user_id = ? and channel_id = ?", [renews ? null : now, me.id, channelId]);
  const event = { userId: me.id, channelId, levelId: mine.levelId, at: now };
  await (renews ? logMember("resume", event) : logMember("cancel", { ...event, endsAt: mine.renewsAt, reason: CANCEL_REASONS.includes(reason ?? "") ? reason : null }));
  refresh();
  return { ok: true as const };
}

export async function setAllowGifts(on: boolean) {
  const me = await viewer();
  if (!me) return { error: "Sign in to continue" };
  await run("update users set allow_gifts = ? where id = ?", [on ? 1 : 0, me.id]);
  return { ok: true as const };
}
