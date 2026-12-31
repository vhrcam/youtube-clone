import "server-only";
import { strikes } from "./copyright";
import { run } from "./db";
import { notify } from "./notifications";
import { type Agreement, AGREEMENTS, DAY, type Payee } from "./partnerTypes";

export type PartnerStatus = "notify" | "review" | "partner" | "rejected" | null;

const REVIEW_TIME = 5 * 60_000;

export const isPartner = async (channelId: string) => (await run("select partner from channels where id = ?", [channelId])).rows[0]?.partner === "partner";

export const runsAds = async (channelId: string) =>
  (await run("select 1 from channels where id = ? and partner = 'partner' and coalesce(watch_terms_at, shorts_terms_at) is not null", [channelId])).rows.length > 0;

export type EarnProgress = {
  subscribers: number;
  uploads90: number;
  watchHours365: number;
  shortsViews90: number;
};

export async function earnProgress(channelId: string, now: number): Promise<EarnProgress> {
  const [channel, uploads, watch, shorts] = await Promise.all([
    run("select subscriber_count from channels where id = ?", [channelId]),
    run("select count(*) n from videos where channel_id = ? and visibility = 'public' and published_at >= ?", [channelId, now - 90 * DAY]),
    run(
      `select coalesce(sum(vv.watch_seconds), 0) seconds from video_views vv join videos v on v.id = vv.video_id
       where v.channel_id = ? and v.visibility = 'public' and v.is_short = 0 and vv.source is not 'ad' and vv.created_at >= ?`,
      [channelId, now - 365 * DAY],
    ),
    run(
      `select count(*) n from video_views vv join videos v on v.id = vv.video_id
       where v.channel_id = ? and v.visibility = 'public' and v.is_short = 1 and vv.source is not 'ad' and vv.created_at >= ?`,
      [channelId, now - 90 * DAY],
    ),
  ]);
  return {
    subscribers: Number(channel.rows[0]?.subscriber_count ?? 0),
    uploads90: Number(uploads.rows[0]?.n ?? 0),
    watchHours365: Number(watch.rows[0]?.seconds ?? 0) / 3600,
    shortsViews90: Number(shorts.rows[0]?.n ?? 0),
  };
}

export const TIERS = {
  fan: { subscribers: 500, uploads: 3, watchHours: 3000, shortsViews: 3_000_000 },
  ads: { subscribers: 1000, uploads: 0, watchHours: 4000, shortsViews: 10_000_000 },
};

export function eligible(p: EarnProgress, tier: keyof typeof TIERS) {
  const t = TIERS[tier];
  return p.subscribers >= t.subscribers && p.uploads90 >= t.uploads && (p.watchHours365 >= t.watchHours || p.shortsViews90 >= t.shortsViews);
}

export async function partnership(channelId: string) {
  const { rows } = await run("select partner, partner_decided_at, payee, base_terms_at, watch_terms_at, shorts_terms_at, commerce_terms_at from channels where id = ?", [channelId]);
  const r = rows[0];
  return {
    status: (r?.partner as PartnerStatus) ?? null,
    decidedAt: r?.partner_decided_at == null ? null : Number(r.partner_decided_at),
    payee: r?.payee ? (JSON.parse(r.payee as string) as Payee) : null,
    accepted: Object.fromEntries((Object.keys(AGREEMENTS) as Agreement[]).map((k) => [k, r?.[`${k}_terms_at`] == null ? null : Number(r[`${k}_terms_at`])])) as Record<Agreement, number | null>,
  };
}

export async function settlePartners() {
  const now = Date.now();
  const { rows } = await run("select id, user_id, partner from channels where partner = 'notify' or (partner = 'review' and coalesce(partner_applied_at, 0) <= ?)", [now - REVIEW_TIME]);
  for (const r of rows) {
    const id = r.id as string;
    const asked = r.partner === "notify";
    if (asked && !eligible(await earnProgress(id, now), "fan")) continue;
    const next = asked ? null : (await strikes(id, now)).length ? "rejected" : "partner";
    const { rowsAffected } = await run("update channels set partner = ?, partner_decided_at = ? where id = ? and partner = ?", [next, asked ? null : now, id, r.partner as string]);
    if (rowsAffected) await notify({ userId: r.user_id as string, type: asked ? "partner_eligible" : next === "partner" ? "partner_accepted" : "partner_rejected", actorChannelId: null });
  }
}
