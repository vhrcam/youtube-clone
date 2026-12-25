import "server-only";
import { AGES, CTAS, GENDERS, type Goal, GOALS, HEADLINE_MAX, MAX_BUDGET, MIN_AD_SECONDS, MIN_BUDGET, TEXT_MAX } from "./adTypes";
import { CATEGORIES } from "./categories";
import { run } from "./db";
import { newId } from "./ids";
import { recordPurchase } from "./purchases";
import { REGION_CODES } from "./regions";
import { thumbnailUrl } from "./videos";

const DAY = 86_400_000;
const IN_FEED = "('home', 'search', 'watch')";

export type PromotionInput = {
  videoId: string;
  goal: Goal;
  headline: string;
  text: string;
  url: string;
  cta: string;
  countries: string[];
  ages: string[];
  genders: string[];
  interests: string[];
  budget: number;
  endsAt: number;
};

export type PromotionStatus = "active" | "paused" | "ended";

export type Promotion = PromotionInput & {
  id: string;
  thumbnail: string;
  spent: number;
  status: PromotionStatus;
  startsAt: number;
  impressions: number;
  views: number;
  visits: number;
  subscribers: number;
  engagement: number;
  followOn: number;
};

export type PromotableVideo = { id: string; title: string; description: string; thumbnail: string; duration: number; isShort: boolean };

export async function channelPromotions(channelId: string, now: number): Promise<Promotion[]> {
  const after = "between s.shown_at and s.shown_at + 259200000";
  const { rows } = await run(
    `select p.*, v.updated_at,
       (select count(*) from ad_serves s where s.promotion_id = p.id) impressions,
       (select count(*) from ad_serves s where s.promotion_id = p.id and (s.viewed_at is not null or (s.clicked_at is not null and s.slot in ${IN_FEED}))) views,
       (select count(*) from ad_serves s where s.promotion_id = p.id and s.clicked_at is not null) visits,
       (select count(distinct b.user_id) from ad_serves s join subscriptions b on b.user_id = s.user_id and b.channel_id = p.channel_id and b.created_at ${after}
          where s.promotion_id = p.id and (s.seconds >= 10 or s.clicked_at is not null)) subscribers,
       (select count(distinct r.user_id) from ad_serves s join video_reactions r on r.user_id = s.user_id and r.video_id = p.video_id and r.value = 1 and r.created_at ${after}
          where s.promotion_id = p.id) likes,
       (select count(distinct m.id) from ad_serves s join channels a on a.user_id = s.user_id join comments m on m.channel_id = a.id and m.video_id = p.video_id and m.created_at ${after}
          where s.promotion_id = p.id) comments,
       (select count(distinct w.id) from ad_serves s join video_views w on w.user_id = s.user_id and w.source != 'ad' and w.created_at between s.shown_at and s.shown_at + 604800000
          join videos o on o.id = w.video_id and o.channel_id = p.channel_id where s.promotion_id = p.id) follow_on
     from promotions p join videos v on v.id = p.video_id where p.channel_id = ? order by p.created_at desc`,
    [channelId],
  );
  const list = (json: unknown) => JSON.parse(json as string) as string[];
  return rows.map((r) => ({
    id: r.id as string,
    videoId: r.video_id as string,
    thumbnail: thumbnailUrl(r.video_id as string, r.updated_at, "mqdefault"),
    goal: r.goal as Goal,
    headline: r.headline as string,
    text: r.description as string,
    url: (r.url as string | null) ?? "",
    cta: (r.cta as string | null) ?? CTAS[0],
    countries: list(r.countries),
    ages: list(r.ages),
    genders: list(r.genders),
    interests: list(r.interests),
    budget: Number(r.budget),
    spent: Math.ceil(Number(r.spent) / 10_000),
    status: Number(r.ends_at) <= now ? "ended" : (r.status as PromotionStatus),
    startsAt: Number(r.starts_at),
    endsAt: Number(r.ends_at),
    impressions: Number(r.impressions),
    views: Number(r.views),
    visits: Number(r.visits),
    subscribers: Number(r.subscribers),
    engagement: Number(r.likes) + Number(r.comments) + Number(r.subscribers),
    followOn: Number(r.follow_on),
  }));
}

export async function promotableVideos(channelId: string): Promise<PromotableVideo[]> {
  const { rows } = await run(
    `select id, title, description, updated_at, duration, is_short from videos
     where channel_id = ? and status = 'ready' and visibility in ('public', 'unlisted') and duration >= ? and (live is null or live = 'ended') order by published_at desc`,
    [channelId, MIN_AD_SECONDS],
  );
  return rows.map((r) => ({
    id: r.id as string,
    title: r.title as string,
    description: r.description as string,
    thumbnail: thumbnailUrl(r.id as string, r.updated_at, "mqdefault"),
    duration: Number(r.duration),
    isShort: Boolean(r.is_short),
  }));
}

export async function averageCosts(now: number): Promise<Record<Goal, number>> {
  const { rows } = await run("select p.goal, avg(s.cost) cost from ad_serves s join promotions p on p.id = s.promotion_id where s.cost > 0 and s.shown_at >= ? group by p.goal", [now - 28 * DAY]);
  const paid = (goal: Goal) => Number(rows.find((r) => r.goal === goal)?.cost ?? GOALS[goal].bid) / 10_000;
  return { growth: paid("growth"), views: paid("views"), visits: paid("visits") };
}

function clean(input: PromotionInput) {
  const headline = input.headline.trim().slice(0, HEADLINE_MAX);
  const url = input.goal === "visits" ? input.url.trim() : "";
  if (!GOALS[input.goal]) return { error: "Choose a goal" };
  if (!headline) return { error: "Your promotion needs a headline" };
  if (input.goal === "visits" && !URL.canParse(url)) return { error: "Enter a website address, like https://example.com" };
  if (url && !/^https?:$/.test(new URL(url).protocol)) return { error: "Website addresses start with http:// or https://" };
  if (!(input.budget >= MIN_BUDGET && input.budget <= MAX_BUDGET)) return { error: "Budgets can be $10 to $5,000" };
  if (!(input.endsAt > Date.now())) return { error: "Choose an end date in the future" };
  const pick = (values: string[], allowed: readonly string[]) => JSON.stringify(values.filter((v) => allowed.includes(v)));
  return {
    row: {
      headline,
      text: input.text.trim().slice(0, TEXT_MAX),
      url: url || null,
      cta: input.goal === "visits" ? (CTAS.includes(input.cta) ? input.cta : CTAS[0]) : null,
      countries: pick(input.countries, REGION_CODES),
      ages: pick(input.ages, AGES),
      genders: pick(input.genders, GENDERS.map(([id]) => id)),
      interests: pick(input.interests, CATEGORIES),
      budget: Math.round(input.budget),
      endsAt: Math.min(input.endsAt, Date.now() + 365 * DAY),
    },
  };
}

export async function createPromotion(userId: string, channelId: string, input: PromotionInput) {
  const { row, error } = clean(input);
  if (!row) return { error };
  if (!(await promotableVideos(channelId)).some((v) => v.id === input.videoId)) return { error: "Only public or unlisted videos that are at least 10 seconds long can be promoted" };
  const now = Date.now();
  await run(
    `insert into promotions (id, user_id, channel_id, video_id, goal, headline, description, url, cta, countries, ages, genders, interests, budget, starts_at, ends_at, created_at)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [newId(), userId, channelId, input.videoId, input.goal, row.headline, row.text, row.url, row.cta, row.countries, row.ages, row.genders, row.interests, row.budget, now, row.endsAt, now],
  );
  await recordPurchase({ userId, kind: "promotion", item: `Promotion: ${row.headline}`, amount: row.budget });
  return {};
}

export async function updatePromotion(userId: string, channelId: string, id: string, input: PromotionInput) {
  const { row, error } = clean(input);
  if (!row) return { error };
  const { rows } = await run("select budget, user_id from promotions where id = ? and channel_id = ? and status != 'ended' and ends_at > ?", [id, channelId, Date.now()]);
  if (!rows[0]) return { error: "This promotion has ended" };
  const added = row.budget - Number(rows[0].budget);
  if (added < 0) return { error: "You can raise a budget, but not lower it" };
  if (added > 0 && rows[0].user_id !== userId) return { error: "Only the person who started this promotion can raise its budget" };
  await run(
    "update promotions set headline = ?, description = ?, url = ?, cta = ?, countries = ?, ages = ?, genders = ?, interests = ?, budget = ?, ends_at = ? where id = ?",
    [row.headline, row.text, row.url, row.cta, row.countries, row.ages, row.genders, row.interests, row.budget, row.endsAt, id],
  );
  if (added > 0) await recordPurchase({ userId, kind: "promotion", item: `Budget increase: ${row.headline}`, amount: added });
  return {};
}

export async function setPromotionStatus(channelId: string, id: string, status: PromotionStatus) {
  const now = Date.now();
  if (status === "ended") await run("update promotions set status = 'ended', ends_at = min(ends_at, ?) where id = ? and channel_id = ?", [now, id, channelId]);
  else await run("update promotions set status = ? where id = ? and channel_id = ? and status != 'ended' and ends_at > ?", [status, id, channelId, now]);
  if (status === "ended") await settlePromotions();
}

export async function settlePromotions() {
  await run("update promotions set status = 'ended' where status != 'ended' and ends_at <= ?", [Date.now()]);
  const { rows } = await run("update promotions set settled = 1 where status = 'ended' and settled = 0 returning user_id, headline, budget, spent");
  for (const r of rows) {
    const left = Number(r.budget) - Math.ceil(Number(r.spent) / 10_000);
    if (left > 0) await recordPurchase({ userId: r.user_id as string, kind: "promotion", item: `Refund: ${r.headline}`, amount: -left });
  }
}

export async function promotionDays(channelId: string, id: string, now: number) {
  const { rows } = await run(
    `select cast((s.shown_at - ?) / ${DAY} as integer) day, count(*) impressions, sum(s.viewed_at is not null or (s.clicked_at is not null and s.slot in ${IN_FEED})) views, sum(s.cost) cost
     from ad_serves s join promotions p on p.id = s.promotion_id where p.id = ? and p.channel_id = ? and s.shown_at >= ? group by day`,
    [now - 28 * DAY, id, channelId, now - 28 * DAY],
  );
  const series = (key: "impressions" | "views" | "cost", scale = 1) => {
    const out = Array<number>(28).fill(0);
    for (const r of rows) out[Math.min(27, Number(r.day))] = Number(r[key]) / scale;
    return out;
  };
  return { labels: Array.from({ length: 28 }, (_, i) => now - (27 - i) * DAY), impressions: series("impressions"), views: series("views"), cost: series("cost", 1_000_000) };
}
