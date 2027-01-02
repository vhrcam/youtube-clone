import "server-only";
import type { Moment } from "@/components/search/KeyMoments";
import { withTests } from "./abTests";
import { parseChapters } from "./chapters";
import { run } from "./db";
import { advanced } from "./features";
import { restrictedFilter } from "./restricted";
import { mediaUrl } from "./media";
import { localizeChannels } from "./translations";
import { CARD_COLUMNS, LISTED, progressColumn, PUBLIC, toCard, type VideoCard } from "./videos";

export type SearchFilters = {
  type?: "video" | "short" | "channel" | "playlist" | "movie";
  date?: "today" | "week" | "month" | "year";
  duration?: "short" | "medium" | "long";
  features?: ("live" | "hd" | "4k" | "cc" | "creativecommons" | "location" | "purchased")[];
  sort?: "relevance" | "popularity";
};

export type ChannelResult = { id: string; handle: string; name: string; avatar: string | null; description: string; subscriberCount: number; verified: boolean };

const DAY = 86_400_000;
const SINCE = { today: DAY, week: 7 * DAY, month: 30 * DAY, year: 365 * DAY };

export function ftsQuery(q: string, join: " " | " OR " = " ") {
  const terms = q.toLowerCase().match(/[\p{L}\p{N}]+/gu);
  return terms?.length ? terms.map((t) => `"${t}"*`).join(join) : null;
}

function moments(id: string, duration: number, description: string, storyboard: string | null): Moment[] {
  const chapters = parseChapters(description, duration);
  const sb = storyboard ? (JSON.parse(storyboard) as { cols: number; rows: number; interval: number; count: number }) : null;
  return chapters.map((c) => {
    if (!sb) return { ...c, frame: null };
    const per = sb.cols * sb.rows;
    const index = Math.min(sb.count - 1, Math.floor(c.start / sb.interval));
    const i = index % per;
    return { ...c, frame: { url: `/stream/${id}/sb/${Math.floor(index / per)}.jpg`, x: i % sb.cols, y: Math.floor(i / sb.cols), cols: sb.cols, rows: sb.rows } };
  });
}

export async function searchVideos(q: string, viewerId: string | null, filters: SearchFilters = {}, now: number) {
  const match = ftsQuery(q);
  if (!match) return { videos: [] as (VideoCard & { description: string; badges: string[]; moments: Moment[] })[], shorts: [] as VideoCard[] };
  const where = [`videos_fts match ?`, LISTED, await restrictedFilter(false)];
  const args: (string | number)[] = [match];
  if (filters.date) {
    where.push("v.published_at >= ?");
    args.push(now - SINCE[filters.date]);
  }
  if (filters.duration === "short") where.push("v.duration < 180");
  if (filters.duration === "medium") where.push("v.duration between 180 and 1200");
  if (filters.duration === "long") where.push("v.duration > 1200");
  for (const f of filters.features ?? []) {
    if (f === "hd") where.push("min(v.width, v.height) >= 720");
    if (f === "4k") where.push("min(v.width, v.height) >= 2160");
    if (f === "cc") where.push("exists (select 1 from captions cap where cap.video_id = v.id and cap.auto = 0)");
    if (f === "creativecommons") where.push("v.license = 'cc'");
    if (f === "live") where.push("v.live is not null");
    if (f === "location") where.push("v.location is not null");
    if (f === "purchased") {
      where.push("exists (select 1 from movie_rights mr where mr.video_id = v.id and mr.user_id = ?)");
      args.push(viewerId ?? "");
    }
  }
  if (filters.type === "movie") where.push("exists (select 1 from movies m where m.video_id = v.id)");
  const order = filters.sort === "popularity" ? "v.views desc" : "bm25(videos_fts, 0, 10, 2, 4, 3) - log(v.views + 10) * 0.15";
  const select = (terms: string) =>
    run(
      `select ${CARD_COLUMNS}, ${progressColumn(viewerId)} position, v.description, v.width, v.height, v.license, v.storyboard, ${advanced()},
         exists (select 1 from captions cap where cap.video_id = v.id and cap.auto = 0) has_captions
       from videos_fts f join videos v on v.id = f.id join channels c on c.id = v.channel_id
       where ${where.join(" and ")} order by ${order} limit 60`,
      [terms, ...args.slice(1)],
    );
  const rows = (await select(match)).rows;
  const loose = ftsQuery(q, " OR ");
  if (rows.length < 20 && loose && loose !== match) {
    const seen = new Set(rows.map((r) => r.id));
    rows.push(...(await select(loose)).rows.filter((r) => !seen.has(r.id)));
  }
  const cards = await withTests(rows.map(toCard), viewerId);
  const all = rows.map((r, i) => {
    const card = cards[i];
    const badges = [
      ...(now - card.publishedAt < 7 * DAY ? ["New"] : []),
      ...(Math.min(Number(r.width), Number(r.height)) >= 2160 ? ["4K"] : []),
      ...(r.has_captions ? ["CC"] : []),
    ];
    return { ...card, description: r.description as string, badges, moments: r.advanced ? moments(card.id, card.duration, r.description as string, r.storyboard as string | null) : [] };
  });
  const shorts = all.filter((v) => v.isShort);
  const videos = all.filter((v) => !v.isShort);
  if (filters.type === "short") return { videos: [], shorts };
  if (filters.type === "video") return { videos, shorts: [] };
  return { videos, shorts };
}

export async function searchChannels(q: string): Promise<ChannelResult[]> {
  const words = q.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  if (!words.length) return [];
  const conditions = words.map(() => "(lower(c.name) like ? or lower(c.handle) like ? or exists (select 1 from channel_languages l where l.channel_id = c.id and lower(l.name) like ?))").join(" and ");
  const args = words.flatMap((w) => Array<string>(3).fill(`%${w}%`));
  const { rows } = await run(
    `select c.id, c.handle, c.name, c.avatar_id, c.description, c.subscriber_count, c.verified,
       (select count(*) from videos v where v.channel_id = c.id and ${PUBLIC}) videos
     from channels c where c.hidden_at is null and ${conditions} order by c.subscriber_count desc limit 3`,
    args,
  );
  const found = rows
    .filter((r) => Number(r.videos) > 0 || Number(r.subscriber_count) > 0)
    .map((r) => ({
      id: r.id as string,
      handle: r.handle as string,
      name: r.name as string,
      avatar: mediaUrl(r.avatar_id as string | null),
      description: r.description as string,
      subscriberCount: Number(r.subscriber_count),
      verified: Boolean(r.verified),
    }));
  return localizeChannels(found);
}

export async function suggestions(q: string, userId: string | null) {
  const query = q.trim().toLowerCase().replace(/\s+/g, " ");
  const history = userId
    ? (
        await run(
          `select query from search_history where user_id = ? and (? = '' or query like ? escape '\\') order by searched_at desc limit ?`,
          [userId, query, `${query.replace(/[%_\\]/g, (m) => `\\${m}`)}%`, query ? 3 : 10],
        )
      ).rows.map((r) => r.query as string)
    : [];
  if (!query) return history.map((text) => ({ text, history: true }));
  const { rows } = await run(`select v.title, v.tags, v.views from videos v where ${PUBLIC} order by v.views desc limit 400`);
  const scores = new Map<string, number>();
  const add = (phrase: string, views: number) => {
    const clean = phrase.toLowerCase().replace(/[^\p{L}\p{N}\s'-]/gu, " ").replace(/\s+/g, " ").trim();
    const words = clean.split(" ");
    for (let start = 0; start < words.length; start++) {
      const candidate = words.slice(start, start + 5).join(" ");
      if (candidate.startsWith(query) && candidate !== query) scores.set(candidate, Math.max(scores.get(candidate) ?? 0, views));
    }
  };
  for (const r of rows) {
    add(r.title as string, Number(r.views));
    for (const tag of JSON.parse(r.tags as string) as string[]) add(tag, Number(r.views) * 1.2);
  }
  const fresh = [...scores.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)
    .map(([text]) => text)
    .filter((t) => !history.includes(t))
    .slice(0, 10 - history.length);
  return [...history.map((text) => ({ text, history: true })), ...fresh.map((text) => ({ text, history: false }))];
}

export async function recordSearch(userId: string, q: string) {
  const query = q.trim().replace(/\s+/g, " ").slice(0, 200);
  if (!query) return;
  const { rows } = await run("select search_history_paused from users where id = ?", [userId]);
  if (rows[0]?.search_history_paused) return;
  await run(
    "insert into search_history (user_id, query, searched_at) values (?, ?, ?) on conflict (user_id, query) do update set searched_at = excluded.searched_at",
    [userId, query.toLowerCase(), Date.now()],
  );
}

export async function removeSearch(userId: string, q: string) {
  await run("delete from search_history where user_id = ? and query = ?", [userId, q]);
}

const g = globalThis as typeof globalThis & { __ytVocab?: { words: Map<string, number>; at: number } };

async function vocabulary() {
  if (g.__ytVocab && Date.now() - g.__ytVocab.at < 600_000) return g.__ytVocab.words;
  const { rows } = await run(`select v.title, v.tags, c.name from videos v join channels c on c.id = v.channel_id where ${PUBLIC}`);
  const words = new Map<string, number>();
  for (const r of rows)
    for (const w of `${r.title} ${(JSON.parse(r.tags as string) as string[]).join(" ")} ${r.name}`.toLowerCase().match(/\p{L}{3,}/gu) ?? []) words.set(w, (words.get(w) ?? 0) + 1);
  g.__ytVocab = { words, at: Date.now() };
  return words;
}

function distance(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

export async function spellCorrect(q: string) {
  const words = await vocabulary();
  let changed = false;
  const fixed = q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      if (w.length < 4 || words.has(w) || !/^\p{L}+$/u.test(w)) return w;
      let best: [string, number, number] | null = null;
      for (const [candidate, count] of words) {
        if (Math.abs(candidate.length - w.length) > 2) continue;
        const d = distance(w, candidate);
        if (d <= (w.length > 6 ? 2 : 1) && (!best || d < best[1] || (d === best[1] && count > best[2]))) best = [candidate, d, count];
      }
      if (!best) return w;
      changed = true;
      return best[0];
    });
  return changed ? fixed.join(" ") : null;
}
