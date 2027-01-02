import "server-only";
import { SHORTS_AD_SHARE, WATCH_AD_SHARE } from "./adTypes";
import { type Scope, scopeOf, TYPE } from "./analytics";
import { run } from "./db";
import { addMonths, PREMIUM_PLANS } from "./premium";
import type { PurchaseKind } from "./purchases";
import { CREATOR_SHARE } from "./supers";
import { CLAIMED } from "./videos";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const SAME_BREAK = 5 * 60_000;
const CENT = 10_000;
const PREMIUM_SHARE = 0.55;
const VIEWS = "from video_views w join videos v on v.id = w.video_id join channels c on c.id = v.channel_id";
const EARNING = `v.ads_on = 1 and c.partner = 'partner' and w.created_at >= iif(v.is_short = 1, c.shorts_terms_at, c.watch_terms_at) and not ${CLAIMED}`;
const SHORTS = `${VIEWS} where v.is_short = 1 and w.watch_seconds >= 3 and w.source != 'ad' and ${EARNING}`;
const SUPERS = "('super_chat', 'super_sticker', 'super_thanks')";
const SOLD = "('membership', 'gift', 'super_chat', 'super_sticker', 'super_thanks')";
const AD_TYPE = "case when ad.duration > 15 then 'skippable' when ad.duration > 6 then 'fixed' else 'bumper' end";

const NOTHING = { watch: 0, shorts: 0, watchPremium: 0, shortsPremium: 0, members: 0, supers: 0, gross: 0, impressions: 0, playbacks: 0, transactions: 0, views: 0, paying: 0 };
type Money = typeof NOTHING;
type Entry = Partial<Money> & { video: string | null; day: string };

const per1000 = (cents: number, n: number) => (n ? (cents / n) * 1000 : 0);
const day = (column: string) => `date(${column} / 1000, 'unixepoch', 'localtime')`;

function within(scope: Scope, channel: string, video: string, kinds = ""): [string, string[]] {
  const [where, ids] = scopeOf(scope);
  return (scope.entity ?? "channel") === "channel" ? [`${channel} = ?`, ids] : [`${video} in (select v.id from videos v where ${where})${kinds}`, ids];
}
const hosted = (scope: Scope) => within(scope, "host_channel_id", "host_video_id", " and host_channel_id = (select channel_id from videos where id = host_video_id)");
const sales = (scope: Scope) => within(scope, "channel_id", "video_id", ` and kind in ${SUPERS}`);

async function shortsRates(since: number, until: number) {
  const [pool, views] = await Promise.all([
    run(`select ${day("shown_at")} day, sum(cost) cost from ad_serves where slot = 'shorts' and shown_at >= ? and shown_at < ? group by 1`, [since, until]),
    run(`select ${day("w.created_at")} day, count(*) n ${SHORTS} and w.created_at >= ? and w.created_at < ? group by 1`, [since, until]),
  ]);
  const shown = new Map(views.rows.map((r) => [r.day, Number(r.n)]));
  return new Map(pool.rows.map((r) => [r.day, shown.has(r.day) ? ((Number(r.cost) / CENT) * SHORTS_AD_SHARE) / shown.get(r.day)! : 0]));
}

async function premiumShares(scope: Scope, since: number, until: number): Promise<Entry[]> {
  const [mine, ids] = scopeOf(scope);
  const at = day("w.created_at");
  const { rows: paid } = await run("select user_id, amount, created_at from purchases where kind = 'premium' and amount > 0 and created_at >= ? and created_at < ?", [since - 366 * DAY, until]);
  const shares = await Promise.all(
    paid.map(async (p) => {
      const from = Number(p.created_at);
      const end = addMonths(from, Object.values(PREMIUM_PLANS).find((plan) => plan.price === Number(p.amount))?.months ?? 1);
      const daily = (Number(p.amount) * PREMIUM_SHARE) / ((end - from) / DAY);
      const { rows } = await run(
        `select ${at} day, v.id, v.is_short, ${mine} mine, sum(w.watch_seconds) * 1.0 / sum(sum(w.watch_seconds)) over (partition by ${at}) share ${VIEWS}
         where w.user_id = ? and ${EARNING} and w.created_at >= ? and w.created_at < ? group by 1, 2`,
        [...ids, p.user_id, Math.max(since, from), Math.min(until, end)],
      );
      return rows.filter((r) => r.mine).map((r) => ({ video: r.id as string, day: r.day as string, [r.is_short ? "shortsPremium" : "watchPremium"]: daily * Number(r.share) }));
    }),
  );
  return shares.flat();
}

// Every cent a set of videos earned, by video and day.
export async function ledger(scope: Scope, since: number, until: number): Promise<Entry[]> {
  const [[mine, ids], [host, hosts], [sold, sellers]] = [scopeOf(scope), hosted(scope), sales(scope)];
  const [ads, shorts, bought, views, rates, premium] = await Promise.all([
    run(
      `select video, day, sum(cost) cost, count(*) n, sum(started) playbacks from (
         select host_video_id video, ${day("shown_at")} day, cost,
           coalesce(shown_at - lag(shown_at) over (partition by host_video_id, iif(viewer = 'seed', id, coalesce(user_id, viewer)) order by shown_at) > iif(slot = 'pre', ${SAME_BREAK}, ${HOUR}), 1) started
         from ad_serves where ${host} and slot in ('pre', 'mid') and shown_at >= ? and shown_at < ?
       ) group by 1, 2`,
      [...hosts, since, until],
    ),
    run(`select v.id video, ${day("w.created_at")} day, count(*) n ${SHORTS} and ${mine} and w.created_at >= ? and w.created_at < ? group by 1, 2`, [...ids, since, until]),
    run(`select video_id video, ${day("created_at")} day, kind in ${SUPERS} super, sum(amount) total, count(*) n from purchases where ${sold} and kind in ${SOLD} and refunded_at is null and created_at >= ? and created_at < ? group by 1, 2, 3`, [...sellers, since, until]),
    run(`select v.id video, ${day("w.created_at")} day, count(*) n, sum(v.is_short = 0 or w.watch_seconds >= 3) paying ${VIEWS} where ${mine} and w.created_at >= ? and w.created_at < ? group by 1, 2`, [...ids, since, until]),
    shortsRates(since, until),
    premiumShares(scope, since, until),
  ]);
  const at = (r: (typeof ads.rows)[number]) => ({ video: r.video as string | null, day: r.day as string });
  return [
    ...ads.rows.map((r) => ({ ...at(r), watch: (Number(r.cost) / CENT) * WATCH_AD_SHARE, gross: Number(r.cost) / CENT, impressions: Number(r.n), playbacks: Number(r.playbacks) })),
    ...shorts.rows.map((r) => ({ ...at(r), shorts: Number(r.n) * (rates.get(r.day) ?? 0) })),
    ...bought.rows.map((r) => (r.super ? { ...at(r), supers: Number(r.total) * CREATOR_SHARE, transactions: Number(r.n) } : { ...at(r), video: null, members: Number(r.total) * CREATOR_SHARE })),
    ...views.rows.map((r) => ({ ...at(r), views: Number(r.n), paying: Number(r.paying) })),
    ...premium,
  ];
}

export function addUp(entries: Entry[]) {
  const m = { ...NOTHING };
  for (const e of entries) for (const key of Object.keys(NOTHING) as (keyof Money)[]) m[key] += e[key] ?? 0;
  const revenue = m.watch + m.shorts + m.watchPremium + m.shortsPremium + m.members + m.supers;
  return { ...m, revenue, rpm: per1000(revenue, m.paying), cpm: per1000(m.gross, m.impressions), playbackCpm: per1000(m.gross, m.playbacks) };
}

export const revenueOf = async (scope: Scope, since: number, until: number) => addUp(await ledger(scope, since, until));

export async function earnings(scope: Scope, since: number, until: number) {
  const [where, ids] = scopeOf(scope);
  const [{ rows }, entries] = await Promise.all([run(`select v.id, v.title, v.updated_at, ${TYPE} type from videos v where ${where}`, ids), ledger(scope, since, until)]);
  const own = Map.groupBy(entries, (e) => e.video);
  return rows.map((v) => ({ id: v.id as string, title: v.title as string, version: v.updated_at, type: v.type as "video" | "short" | "live", ...addUp(own.get(v.id as string) ?? []) }));
}

export async function monthlyRevenue(scope: Scope, now: number) {
  const today = new Date(now);
  const months = Array.from({ length: 6 }, (_, i) => new Date(today.getFullYear(), today.getMonth() - i, 1));
  const entries = await ledger(scope, months[5].getTime(), now);
  return months.map((m, i) => {
    const key = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, "0")}`;
    return { label: m.toLocaleDateString("en-US", { month: "long", year: "numeric" }), amount: addUp(entries.filter((e) => e.day.startsWith(key))).revenue, ongoing: i === 0 };
  });
}

export async function adTypes(scope: Scope, since: number, until: number) {
  const [host, hosts] = hosted(scope);
  const { rows } = await run(
    `select ${AD_TYPE} type, ${day("shown_at")} day, sum(cost) cost, count(*) n from ad_serves s join promotions p on p.id = s.promotion_id join videos ad on ad.id = p.video_id
     where ${host} and slot in ('pre', 'mid') and shown_at >= ? and shown_at < ? group by 1, 2`,
    [...hosts, since, until],
  );
  return rows.map((r) => ({ type: r.type as string, video: null, day: r.day as string, watch: (Number(r.cost) / CENT) * WATCH_AD_SHARE, gross: Number(r.cost) / CENT, impressions: Number(r.n) }));
}

export async function salesByKind(scope: Scope, since: number, until: number) {
  const [sold, sellers] = sales(scope);
  const { rows } = await run(`select kind, ${day("created_at")} day, sum(amount) total, count(*) n from purchases where ${sold} and kind in ${SOLD} and refunded_at is null and created_at >= ? and created_at < ? group by 1, 2`, [...sellers, since, until]);
  return rows.map((r) => ({ kind: r.kind as PurchaseKind, day: r.day as string, amount: Number(r.total) * CREATOR_SHARE, count: Number(r.n) }));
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
  return rows.map((r) => ({ label: r.label as string, count: Number(r.n), amount: Number(r.total) * CREATOR_SHARE }));
}

export async function levelIncome(channelId: string, since: number, until: number) {
  const { rows } = await run(
    `select iif(kind = 'gift', 'Gift memberships', substr(item, instr(item, ' membership: ') + 13)) label, count(*) n, sum(amount) total from purchases
     where channel_id = ? and kind in ('membership', 'gift') and refunded_at is null and created_at >= ? and created_at < ? group by 1 order by total desc`,
    [channelId, since, until],
  );
  return rows.map((r) => ({ label: r.label as string, count: Number(r.n), amount: Number(r.total) * CREATOR_SHARE }));
}
