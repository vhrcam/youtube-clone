import "server-only";
import { run } from "./db";
import { BRAND } from "./brand";
import { newId } from "./ids";
import { addMonths, PREMIUM_PLANS, type PremiumPlanId } from "./premium";

export type PurchaseKind = "premium" | "membership" | "gift" | "super_chat" | "super_sticker" | "super_thanks" | "promotion" | "movie_rent" | "movie_buy";

export type Purchase = { id: string; kind: PurchaseKind; item: string; amount: number; currency: string; channelId: string | null; videoId: string | null; createdAt: number; refunded: boolean };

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
  const { rows } = await run("select id, kind, item, amount, currency, channel_id, video_id, created_at, refunded_at from purchases where user_id = ? order by created_at desc limit 200", [userId]);
  return rows.map((r) => ({
    id: r.id as string,
    kind: r.kind as PurchaseKind,
    item: r.item as string,
    amount: Number(r.amount),
    currency: r.currency as string,
    channelId: (r.channel_id as string | null) ?? null,
    videoId: (r.video_id as string | null) ?? null,
    createdAt: Number(r.created_at),
    refunded: r.refunded_at != null,
  }));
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

export async function familyManager(userId: string) {
  const { rows } = await run(
    "select trim(p.first_name || ' ' || coalesce(p.last_name, '')) name from family_members f join users p on p.id = f.owner_id where f.user_id = ? and f.joined_at is not null",
    [userId],
  );
  return (rows[0]?.name as string | undefined) ?? null;
}
