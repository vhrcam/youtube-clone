import "server-only";
import { run } from "./db";
import { BRAND } from "./brand";
import { newId } from "./ids";
import { addMonths, PREMIUM_PLANS, type PremiumPlanId } from "./premium";
import { CREATOR_SHARE } from "./supers";

export type PurchaseKind = "premium" | "membership" | "gift" | "super_chat" | "super_sticker" | "super_thanks" | "promotion";

export type Purchase = { id: string; kind: PurchaseKind; item: string; amount: number; currency: string; channelId: string | null; videoId: string | null; createdAt: number };

export async function recordPurchase(p: { userId: string; kind: PurchaseKind; item: string; amount: number; channelId?: string | null; videoId?: string | null; at?: number }) {
  const id = newId();
  await run("insert into purchases (id, user_id, kind, item, amount, currency, channel_id, video_id, created_at) values (?, ?, ?, ?, ?, 'USD', ?, ?, ?)", [
    id,
    p.userId,
    p.kind,
    p.item,
    p.amount,
    p.channelId ?? null,
    p.videoId ?? null,
    p.at ?? Date.now(),
  ]);
  return id;
}

export async function userPurchases(userId: string): Promise<Purchase[]> {
  const { rows } = await run("select id, kind, item, amount, currency, channel_id, video_id, created_at from purchases where user_id = ? order by created_at desc limit 200", [userId]);
  return rows.map((r) => ({
    id: r.id as string,
    kind: r.kind as PurchaseKind,
    item: r.item as string,
    amount: Number(r.amount),
    currency: r.currency as string,
    channelId: (r.channel_id as string | null) ?? null,
    videoId: (r.video_id as string | null) ?? null,
    createdAt: Number(r.created_at),
  }));
}

export async function channelRevenue(channelId: string, since: number, until: number) {
  const { rows } = await run("select kind, sum(amount) total, count(*) n from purchases where channel_id = ? and created_at >= ? and created_at < ? group by kind", [channelId, since, until]);
  const by = (kind: PurchaseKind) => rows.find((r) => r.kind === kind);
  const net = (kind: PurchaseKind) => Math.round(Number(by(kind)?.total ?? 0) * CREATOR_SHARE);
  const count = (kind: PurchaseKind) => Number(by(kind)?.n ?? 0);
  const parts = { membership: net("membership") + net("gift"), super_chat: net("super_chat"), super_sticker: net("super_sticker"), super_thanks: net("super_thanks") };
  return {
    ...parts,
    counts: { membership: count("membership") + count("gift"), super_chat: count("super_chat"), super_sticker: count("super_sticker"), super_thanks: count("super_thanks") },
    total: parts.membership + parts.super_chat + parts.super_sticker + parts.super_thanks,
  };
}

export async function channelSupers(channelId: string) {
  const { rows } = await run("select super_chat_on, super_stickers_on, super_thanks_on from channels where id = ?", [channelId]);
  const r = rows[0];
  return { chat: Boolean(r?.super_chat_on), stickers: Boolean(r?.super_stickers_on), thanks: Boolean(r?.super_thanks_on) };
}

export type PremiumState = { plan: PremiumPlanId; until: number; renews: boolean; trial: boolean; active: boolean; trialUsed: boolean };

export async function premiumState(userId: string): Promise<PremiumState | null> {
  const { rows } = await run("select premium_plan, premium_until, premium_renews, premium_trial_used from users where id = ?", [userId]);
  const r = rows[0];
  if (!r) return null;
  const trialUsed = Boolean(r.premium_trial_used);
  if (!r.premium_plan) return trialUsed ? { plan: "individual", until: 0, renews: false, trial: false, active: false, trialUsed } : null;
  const plan = r.premium_plan as PremiumPlanId;
  const info = PREMIUM_PLANS[plan];
  let until = Number(r.premium_until);
  const renews = Boolean(r.premium_renews);
  const now = Date.now();
  if (renews && until <= now) {
    const charges: number[] = [];
    const from = until;
    while (until <= now) {
      charges.push(until);
      until = addMonths(until, info.months);
    }
    const { rowsAffected } = await run("update users set premium_until = ? where id = ? and premium_until = ?", [until, userId, from]);
    if (rowsAffected) for (const at of charges) await recordPurchase({ userId, kind: "premium", item: `${BRAND} ${info.name} (${info.label})`, amount: info.price, at });
  }
  const { rows: paid } = await run("select count(*) n from purchases where user_id = ? and kind = 'premium' and amount > 0", [userId]);
  return { plan, until, renews, trial: Number(paid[0].n) === 0, active: renews || until > now, trialUsed };
}

export async function dailyRevenue(channelId: string, days: number, now: number) {
  const DAY = 86_400_000;
  const start = now - days * DAY;
  const { rows } = await run("select kind, amount, created_at from purchases where channel_id = ? and created_at >= ? and created_at < ?", [channelId, start, now]);
  const zero = () => Array.from({ length: days }, () => 0);
  const series = { total: zero(), memberships: zero(), supers: zero() };
  for (const r of rows) {
    const i = Math.min(days - 1, Math.floor((Number(r.created_at) - start) / DAY));
    const net = (Number(r.amount) * CREATOR_SHARE) / 100;
    series.total[i] += net;
    if (r.kind === "membership" || r.kind === "gift") series.memberships[i] += net;
    else series.supers[i] += net;
  }
  return { labels: Array.from({ length: days }, (_, i) => start + i * DAY), ...series };
}

export async function topEarning(channelId: string, since: number) {
  const { rows } = await run(
    `select v.id, v.title, v.updated_at, sum(p.amount) total, count(*) n from purchases p join videos v on v.id = p.video_id
     where p.channel_id = ? and p.created_at >= ? and p.kind in ('super_chat', 'super_sticker', 'super_thanks') group by v.id order by total desc limit 10`,
    [channelId, since],
  );
  return rows.map((r) => ({ id: r.id as string, title: r.title as string, version: r.updated_at, revenue: Math.round(Number(r.total) * CREATOR_SHARE), count: Number(r.n) }));
}
