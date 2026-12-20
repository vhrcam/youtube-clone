import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { CATEGORIES } from "./categories";
import { run } from "./db";
import { hypeLeaderboard, type HypeEntry } from "./hype";
import { regionName } from "./regions";
import { CARD_COLUMNS, progressColumn, PUBLIC, toCard, type VideoCard } from "./videos";

const DAY = 86_400_000;

type MusicChart = { key: string; period: "daily" | "weekly"; title: (country: string) => string; shorts: boolean; days: number; limit: number; live?: boolean; trending?: boolean };

const MUSIC: MusicChart[] = [
  { key: "trending", period: "daily", title: (c) => `Trending 20 ${c}`, shorts: false, days: 1, limit: 20, trending: true },
  { key: "daily-videos", period: "daily", title: (c) => `Daily Top Music Videos - ${c}`, shorts: false, days: 1, limit: 100 },
  { key: "daily-shorts", period: "daily", title: (c) => `Daily Top Songs on Shorts - ${c}`, shorts: true, days: 1, limit: 100 },
  { key: "weekly-live", period: "weekly", title: (c) => `Top 100 Live Performances - ${c}`, shorts: false, days: 7, limit: 100, live: true },
  { key: "weekly-videos", period: "weekly", title: (c) => `Top 100 Music Videos ${c}`, shorts: false, days: 7, limit: 100 },
  { key: "weekly-shorts", period: "weekly", title: (c) => `Weekly Top Songs on Shorts - ${c}`, shorts: true, days: 7, limit: 100 },
];

export const HYPE_SHELVES: Record<string, string> = {
  Gaming: "Gaming",
  Sports: "Sports",
  Music: "Music",
  "Howto & Style": "DIY",
  "Science & Technology": "Science & tech",
  "Film & Animation": "Film & animation",
  Entertainment: "Entertainment",
  Comedy: "Comedy",
  Education: "Education",
  "News & Politics": "News",
  "Travel & Events": "Travel",
  "People & Blogs": "Vlogs",
  "Pets & Animals": "Animals",
  "Autos & Vehicles": "Vehicles",
  "Nonprofits & Activism": "Nonprofits",
};

export const chartId = (key: string) => "OL" + createHash("sha256").update(`chart:${key}`).digest("base64url").slice(0, 39);

const KEYS = new Map([...MUSIC.map((m) => m.key), "hype", ...CATEGORIES.map((c) => `hype:${c}`)].map((k) => [chartId(k), k]));

export const isChart = (list: string | null | undefined) => Boolean(list && KEYS.has(list));

export async function chartCountry() {
  const code = (await cookies()).get("gl")?.value;
  return regionName(code && /^[A-Z]{2}$/.test(code) ? code : "US");
}

async function musicVideos(chart: MusicChart, viewerId: string | null) {
  const now = Date.now();
  const recent = `(select count(*) from video_views vv where vv.video_id = v.id and vv.created_at > ${now - chart.days * DAY})`;
  const before = `(select count(*) from video_views vv where vv.video_id = v.id and vv.created_at between ${now - 8 * DAY} and ${now - DAY})`;
  const { rows } = await run(
    `select ${CARD_COLUMNS}, ${progressColumn(viewerId)} position, ${recent} recent
     from videos v join channels c on c.id = v.channel_id
     where ${PUBLIC} and v.category = 'Music' and v.is_short = ?${chart.live ? " and v.live = 'ended'" : ""} and ${recent} > 0
     order by ${chart.trending ? `${recent} * 7.0 / (${before} + 7)` : recent} desc, v.views desc limit ?`,
    [chart.shorts ? 1 : 0, chart.limit],
  );
  return rows.map(toCard);
}

export type ChartCard = { id: string; title: string; period: "daily" | "weekly"; count: number; thumbnail: string | null; firstVideo: string | null };

export async function musicCharts(viewerId: string | null): Promise<ChartCard[]> {
  const country = await chartCountry();
  const lists = await Promise.all(MUSIC.map(async (m) => ({ m, videos: await musicVideos(m, viewerId) })));
  return lists
    .filter((l) => l.videos.length)
    .map(({ m, videos }) => ({ id: chartId(m.key), title: m.title(country), period: m.period, count: videos.length, thumbnail: videos[0].thumbnail, firstVideo: videos[0].id }));
}

export type HypeShelf = { title: string; category: string | null; id: string; entries: HypeEntry[] };

export async function hypeShelves(viewerId: string | null): Promise<HypeShelf[]> {
  const board = await hypeLeaderboard(viewerId);
  if (!board.length) return [];
  const categories = [...new Set(board.map((e) => e.category))].filter((c) => HYPE_SHELVES[c]);
  return [
    { title: "Top 100", category: null, id: chartId("hype"), entries: board },
    ...categories.map((c) => ({ title: HYPE_SHELVES[c], category: c, id: chartId(`hype:${c}`), entries: board.filter((e) => e.category === c).slice(0, 50) })),
  ];
}

export type ChartList = { id: string; title: string; owner: string | null; videos: VideoCard[]; ranks: (number | null)[]; updatedAt: number };

export async function chartList(list: string, viewerId: string | null): Promise<ChartList | null> {
  const key = KEYS.get(list);
  if (!key) return null;
  const country = await chartCountry();
  if (key === "hype" || key.startsWith("hype:")) {
    const category = key === "hype" ? null : key.slice(5);
    const board = (await hypeLeaderboard(viewerId)).filter((e) => !category || e.category === category).slice(0, category ? 50 : 100);
    return {
      id: list,
      title: category ? `Top hyped in ${HYPE_SHELVES[category] ?? category}` : `${country}'s top hyped videos`,
      owner: null,
      videos: board.map((e) => e.video),
      ranks: board.map((e) => e.rank),
      updatedAt: Date.now(),
    };
  }
  const chart = MUSIC.find((m) => m.key === key)!;
  const videos = await musicVideos(chart, viewerId);
  return { id: list, title: chart.title(country), owner: "YouTube Charts", videos, ranks: videos.map((_, i) => i + 1), updatedAt: Date.now() };
}

export async function hypeDescriptions(ids: string[]) {
  if (!ids.length) return new Map<string, string>();
  const { rows } = await run(`select id, description from videos where id in (${ids.map(() => "?").join(", ")})`, ids);
  return new Map(rows.map((r) => [r.id as string, r.description as string]));
}
