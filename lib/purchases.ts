import "server-only";
import { run } from "./db";
import { newId } from "./ids";
import { CREATOR_SHARE } from "./supers";

export type PurchaseKind = "premium" | "membership" | "super_chat" | "super_sticker" | "super_thanks";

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
  const parts = { membership: net("membership"), super_chat: net("super_chat"), super_sticker: net("super_sticker"), super_thanks: net("super_thanks") };
  return {
    ...parts,
    counts: { membership: count("membership"), super_chat: count("super_chat"), super_sticker: count("super_sticker"), super_thanks: count("super_thanks") },
    total: parts.membership + parts.super_chat + parts.super_sticker + parts.super_thanks,
  };
}

export async function channelSupers(channelId: string) {
  const { rows } = await run("select super_chat_on, super_stickers_on, super_thanks_on from channels where id = ?", [channelId]);
  const r = rows[0];
  return { chat: Boolean(r?.super_chat_on), stickers: Boolean(r?.super_stickers_on), thanks: Boolean(r?.super_thanks_on) };
}
