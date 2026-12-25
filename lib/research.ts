import "server-only";
import { run } from "./db";
import type { ResearchKey, ResearchQuery } from "./researchTypes";
import { ftsQuery } from "./search";
import { PUBLIC, thumbnailUrl, videoCards } from "./videos";

const DAY = 86_400_000;
const SCORED = `select v.id, v.title, v.updated_at, v.is_short, v.views, v.duration, v.published_at, v.channel_id,
    case when count(*) over earlier >= 2 then 1.0 * v.views / nullif(avg(v.views) over earlier, 0) end score
  from videos v where ${PUBLIC} window earlier as (partition by v.channel_id, v.is_short order by v.published_at rows between 10 preceding and 1 preceding)`;

export async function outliers(channelId: string) {
  const { rows } = await run(`select * from (${SCORED}) where channel_id = ? order by published_at desc`, [channelId]);
  return rows.map((r) => ({ id: r.id as string, title: r.title as string, thumbnail: thumbnailUrl(r.id as string, r.updated_at, "mqdefault"), short: Boolean(r.is_short), score: r.score == null ? null : Number(r.score) }));
}

export async function researchVideos(channelId: string, viewerId: string, { q, like, mine, filters }: ResearchQuery, now: number) {
  const where = ["s.channel_id != ?"];
  const args: (string | number)[] = [channelId];
  const columns: Record<ResearchKey, string> = {
    type: "s.is_short",
    views: "s.views",
    score: "s.score",
    date: `(${now} - s.published_at) / ${DAY}.0`,
    subs: "c.subscriber_count",
    length: "s.duration",
    age: `(${now} - c.created_at) / ${DAY}.0`,
  };
  for (const [key, value] of Object.entries(filters) as [ResearchKey, string][]) {
    const [min, max] = value.split("-");
    if (key === "type") where.push(`s.is_short = ${value === "short" ? 1 : 0}`);
    else where.push(`${columns[key]} >= ${Number(min)}${max ? ` and ${columns[key]} < ${Number(max)}` : ""}`);
  }
  if (mine) {
    where.push("s.id in (select h.video_id from watch_history h where h.user_id in (select w.user_id from watch_history w join videos m on m.id = w.video_id where m.channel_id = ? and w.user_id != ?))");
    args.push(channelId, viewerId);
  }
  const seed = like ? ((await run(`select v.title from videos v where v.id = ? and ${PUBLIC}`, [like])).rows[0]?.title as string | undefined) : undefined;
  const match = seed ? ftsQuery((seed.match(/[\p{L}\p{N}]{4,}/gu) ?? [seed]).join(" "), " OR ") : ftsQuery(q);
  if (match) {
    where.push("videos_fts match ?", "s.id != ?");
    args.push(match, like ?? "");
  } else if (q) return { seed, videos: [] };
  else if (!filters.score) where.push("s.score >= 1.1");
  const { rows } = await run(
    `select s.id, s.score from (${SCORED}) s join channels c on c.id = s.channel_id ${match ? "join videos_fts f on f.id = s.id" : ""}
     where ${where.join(" and ")} order by ${match ? "bm25(videos_fts, 0, 10, 2, 4, 3)" : "s.score desc"} limit 24`,
    args,
  );
  const scores = new Map(rows.map((r) => [r.id as string, r.score == null ? null : Number(r.score)]));
  return { seed, videos: (await videoCards([...scores.keys()])).map((v) => ({ ...v, score: scores.get(v.id) ?? null })) };
}

export type Trend = { query: string; searchers: number; volume: "High" | "Medium" | "Low"; gap: boolean };

export async function searchTrends({ since, channelId, q, limit = 15 }: { since: number; channelId?: string; q?: string; limit?: number }): Promise<Trend[]> {
  const where = ["h.searched_at >= ?"];
  const args: (string | number)[] = [since];
  if (channelId) {
    where.push("h.user_id in (select w.user_id from watch_history w join videos v on v.id = w.video_id where v.channel_id = ?)");
    args.push(channelId);
  }
  for (const word of (q ?? "").toLowerCase().split(/\s+/).filter(Boolean).slice(0, 5)) {
    where.push("h.query like ?");
    args.push(`%${word.replace(/[%_]/g, "")}%`);
  }
  const { rows } = await run(`select h.query, count(*) n from search_history h where ${where.join(" and ")} group by h.query order by n desc, h.query limit ?`, [...args, limit]);
  const { rows: totals } = await run("select query, count(*) n from search_history where searched_at >= ? group by query", [since]);
  const overall = new Map(totals.map((t) => [t.query as string, Number(t.n)]));
  const max = Math.max(1, ...overall.values());
  return Promise.all(
    rows.map(async (r) => {
      const match = ftsQuery(r.query as string);
      const found = match ? await run(`select count(*) n from videos_fts f join videos v on v.id = f.id where videos_fts match ? and ${PUBLIC}`, [match]) : null;
      const n = overall.get(r.query as string) ?? Number(r.n);
      return { query: r.query as string, searchers: Number(r.n), volume: n >= max * 0.5 ? "High" : n >= max * 0.2 ? "Medium" : "Low", gap: Number(found?.rows[0]?.n ?? 0) === 0 } as Trend;
    }),
  );
}
