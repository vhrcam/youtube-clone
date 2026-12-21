import "server-only";
import { run } from "./db";
import { ftsQuery } from "./search";
import { PUBLIC } from "./videos";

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
