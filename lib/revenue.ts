import "server-only";
import { SHORTS_AD_SHARE, WATCH_AD_SHARE } from "./adTypes";
import { type Scope, scopeOf } from "./analytics";
import { run } from "./db";
import { addMonths, PREMIUM_PLANS } from "./premium";
import type { PurchaseKind } from "./purchases";
import { CREATOR_SHARE } from "./supers";

const DAY = 86_400_000;
const CENT = 10_000;
const PREMIUM_SHARE = 0.55;
const VIEWS = "from video_views w join videos v on v.id = w.video_id join channels c on c.id = v.channel_id";
const EARNING = "v.ads_on = 1 and c.partner = 'partner' and w.created_at >= iif(v.is_short = 1, c.shorts_terms_at, c.watch_terms_at)";
const SUPERS = "('super_chat', 'super_sticker', 'super_thanks')";

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const per1000 = (cents: number, n: number) => (n ? (cents / n) * 1000 : 0);
const days = (since: number, until: number) => Math.max(1, Math.ceil((until - since) / DAY));
const day = (column: string, since: number, until: number) => `min(${days(since, until) - 1}, cast((${column} - ${since}) / ${DAY} as integer))`;

function within(scope: Scope, channel: string, video: string, kinds = ""): [string, string[]] {
  const [where, ids] = scopeOf(scope);
  return (scope.entity ?? "channel") === "channel" ? [`${channel} = ?`, ids] : [`${video} in (select v.id from videos v where ${where})${kinds}`, ids];
}
const hosted = (scope: Scope) => within(scope, "host_channel_id", "host_video_id");
const sales = (scope: Scope) => within(scope, "channel_id", "video_id", ` and kind in ${SUPERS}`);

async function shortsRates(since: number, until: number) {
  const [pool, views] = await Promise.all([
    run(`select ${day("shown_at", since, until)} i, sum(cost) cost from ad_serves where slot = 'shorts' and shown_at >= ? and shown_at < ? group by 1`, [since, until]),
    run(`select ${day("w.created_at", since, until)} i, count(*) n ${VIEWS} where v.is_short = 1 and ${EARNING} and w.source != 'ad' and w.created_at >= ? and w.created_at < ? group by 1`, [since, until]),
  ]);
  const rates = Array<number>(days(since, until)).fill(0);
  for (const v of views.rows) rates[Number(v.i)] = ((Number(pool.rows.find((p) => p.i === v.i)?.cost ?? 0) / CENT) * SHORTS_AD_SHARE) / Number(v.n);
  return rates;
}

async function adSeries(scope: Scope, since: number, until: number) {
  const [mine, ids] = scopeOf(scope);
  const [host, hosts] = hosted(scope);
  const [watch, shorts, rates, paid] = await Promise.all([
    run(`select ${day("shown_at", since, until)} i, sum(cost) cost, count(*) n from ad_serves where ${host} and slot in ('pre', 'mid') and shown_at >= ? and shown_at < ? group by 1`, [...hosts, since, until]),
    run(`select ${day("w.created_at", since, until)} i, count(*) n ${VIEWS} where ${mine} and v.is_short = 1 and ${EARNING} and w.source != 'ad' and w.created_at >= ? and w.created_at < ? group by 1`, [...ids, since, until]),
    shortsRates(since, until),
    run("select user_id, amount, created_at from purchases where kind = 'premium' and amount > 0 and created_at >= ? and created_at < ?", [since - 366 * DAY, until]),
  ]);
  const zero = () => Array<number>(days(since, until)).fill(0);
  const out = { watch: zero(), shorts: zero(), premium: zero(), gross: zero(), impressions: zero() };
  for (const r of watch.rows) {
    const i = Number(r.i);
    out.gross[i] = Number(r.cost) / CENT;
    out.watch[i] = out.gross[i] * WATCH_AD_SHARE;
    out.impressions[i] = Number(r.n);
  }
  for (const r of shorts.rows) out.shorts[Number(r.i)] = Number(r.n) * rates[Number(r.i)];
  for (const p of paid.rows) {
    const from = Number(p.created_at);
    const end = addMonths(from, Object.values(PREMIUM_PLANS).find((plan) => plan.price === Number(p.amount))?.months ?? 1);
    const { rows } = await run(
      `select ${day("w.created_at", since, until)} i, sum(w.watch_seconds) total, sum(w.watch_seconds * (${mine})) mine ${VIEWS}
       where w.user_id = ? and ${EARNING} and w.created_at >= ? and w.created_at < ? group by 1`,
      [...ids, p.user_id, Math.max(since, from), Math.min(until, end)],
    );
    const daily = (Number(p.amount) * PREMIUM_SHARE) / ((end - from) / DAY);
    for (const r of rows) if (Number(r.total)) out.premium[Number(r.i)] += (daily * Number(r.mine)) / Number(r.total);
  }
  return out;
}

export async function revenueOf(scope: Scope, since: number, until: number) {
  const [mine, ids] = sales(scope);
  const [{ rows }, ads] = await Promise.all([
    run(`select kind, sum(amount) total, count(*) n from purchases where ${mine} and refunded_at is null and created_at >= ? and created_at < ? group by kind`, [...ids, since, until]),
    adSeries(scope, since, until),
  ]);
  const by = (kind: PurchaseKind) => rows.find((r) => r.kind === kind);
  const net = (kind: PurchaseKind) => Math.round(Number(by(kind)?.total ?? 0) * CREATOR_SHARE);
  const count = (kind: PurchaseKind) => Number(by(kind)?.n ?? 0);
  const sold = { membership: net("membership") + net("gift"), super_chat: net("super_chat"), super_sticker: net("super_sticker"), super_thanks: net("super_thanks") };
  const parts = {
    watch_ads: Math.round(sum(ads.watch)),
    shorts_ads: Math.round(sum(ads.shorts)),
    premium: Math.round(sum(ads.premium)),
    ...sold,
  };
  return {
    ...parts,
    sold: sum(Object.values(sold)),
    counts: { membership: count("membership") + count("gift"), super_chat: count("super_chat"), super_sticker: count("super_sticker"), super_thanks: count("super_thanks") },
    impressions: sum(ads.impressions),
    cpm: per1000(sum(ads.gross), sum(ads.impressions)),
    total: sum(Object.values(parts)),
  };
}

export async function dailyRevenue(scope: Scope, since: number, until: number) {
  const [[where, ids], [sold, sellers]] = [scopeOf(scope), sales(scope)];
  const [bought, views, ads] = await Promise.all([
    run(`select ${day("created_at", since, until)} i, sum(amount) total from purchases where ${sold} and refunded_at is null and created_at >= ? and created_at < ? group by 1`, [...sellers, since, until]),
    run(`select ${day("w.created_at", since, until)} i, count(*) n ${VIEWS} where ${where} and w.created_at >= ? and w.created_at < ? group by 1`, [...ids, since, until]),
    adSeries(scope, since, until),
  ]);
  const total = ads.watch.map((cents, i) => cents + ads.shorts[i] + ads.premium[i]);
  const fans = Array<number>(total.length).fill(0);
  for (const r of bought.rows) fans[Number(r.i)] = Number(r.total) * CREATOR_SHARE;
  fans.forEach((cents, i) => (total[i] += cents));
  const seen = Array<number>(total.length).fill(0);
  for (const r of views.rows) seen[Number(r.i)] = Number(r.n);
  return {
    labels: total.map((_, i) => since + i * DAY),
    total: total.map((cents) => cents / 100),
    sold: fans.map((cents) => cents / 100),
    rpm: total.map((cents, i) => per1000(cents, seen[i]) / 100),
    cpm: ads.gross.map((cents, i) => per1000(cents, ads.impressions[i]) / 100),
    views: sum(seen),
  };
}

export async function membershipIncome(channelId: string, since: number, until: number) {
  const { rows } = await run(
    `select case when kind = 'gift' then 'Gift memberships' when first then 'New sign-ups' else 'Recurring payments' end label, sum(case when kind = 'gift' then cast(item as integer) else 1 end) n, sum(amount) total from (
       select p.kind, p.item, p.amount, not exists (select 1 from purchases q where q.user_id = p.user_id and q.channel_id = p.channel_id and q.kind = 'membership' and q.created_at < p.created_at
         and q.created_at >= coalesce((select max(e.created_at) from member_events e where e.user_id = p.user_id and e.channel_id = p.channel_id and e.kind = 'join' and e.created_at <= p.created_at), 0)) first
       from purchases p where p.channel_id = ? and p.kind in ('membership', 'gift') and p.refunded_at is null and p.created_at >= ? and p.created_at < ?
     ) group by 1 order by total desc`,
    [channelId, since, until],
  );
  return rows.map((r) => ({ label: r.label as string, count: Number(r.n), amount: Math.round(Number(r.total) * CREATOR_SHARE) }));
}

export async function monthlyRevenue(scope: Scope, now: number) {
  const today = new Date(now);
  return Promise.all(
    Array.from({ length: 6 }, async (_, i) => {
      const from = new Date(today.getFullYear(), today.getMonth() - i, 1);
      const to = new Date(today.getFullYear(), today.getMonth() - i + 1, 1);
      const { total } = await revenueOf(scope, from.getTime(), Math.min(now, to.getTime()));
      return { label: from.toLocaleDateString("en-US", { month: "long", year: "numeric" }), amount: total, ongoing: i === 0 };
    }),
  );
}

export async function videoRevenue(channelId: string, videoId: string, since: number, until: number) {
  const [{ total, impressions, cpm }, { rows }] = await Promise.all([
    revenueOf({ channelId, entity: `video:${videoId}` }, since, until),
    run("select count(*) n from video_views where video_id = ? and created_at >= ? and created_at < ?", [videoId, since, until]),
  ]);
  return { revenue: total, rpm: Math.round(per1000(total, Number(rows[0].n))), impressions, cpm: Math.round(cpm) };
}

export async function topEarning(scope: Scope, since: number, until: number, limit = 10) {
  const [[where, ids], [host, hosts], [sold, sellers]] = [scopeOf(scope), hosted(scope), sales(scope)];
  const [videos, shorts, ads, supers, rates] = await Promise.all([
    run(
      `select v.id, v.title, v.updated_at, v.is_short, (select count(*) from video_views w where w.video_id = v.id and w.created_at >= ? and w.created_at < ?) views
       from videos v where ${where}`,
      [since, until, ...ids],
    ),
    run(`select v.id, ${day("w.created_at", since, until)} i, count(*) n ${VIEWS} where ${where} and v.is_short = 1 and ${EARNING} and w.source != 'ad' and w.created_at >= ? and w.created_at < ? group by 1, 2`, [...ids, since, until]),
    run(`select host_video_id id, sum(cost) cost from ad_serves where ${host} and slot in ('pre', 'mid') and shown_at >= ? and shown_at < ? group by 1`, [...hosts, since, until]),
    run(`select video_id id, sum(amount) total from purchases where ${sold} and kind in ${SUPERS} and refunded_at is null and created_at >= ? and created_at < ? group by 1`, [...sellers, since, until]),
    shortsRates(since, until),
  ]);
  return videos.rows
    .map((v) => {
      const own = (rows: typeof videos.rows) => rows.filter((r) => r.id === v.id);
      const fromAds = own(ads.rows).reduce((a, r) => a + (Number(r.cost) / CENT) * WATCH_AD_SHARE, 0) + own(shorts.rows).reduce((a, r) => a + Number(r.n) * rates[Number(r.i)], 0);
      const fromFans = own(supers.rows).reduce((a, r) => a + Number(r.total) * CREATOR_SHARE, 0);
      const revenue = fromAds + fromFans;
      return { id: v.id as string, title: v.title as string, version: v.updated_at, isShort: Boolean(v.is_short), views: Number(v.views), revenue: Math.round(revenue), rpm: Math.round(per1000(revenue, Number(v.views))) };
    })
    .filter((v) => v.revenue > 0)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, limit);
}
