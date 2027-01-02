import "server-only";
import type { InStatement, InValue } from "@libsql/client";
import { run } from "./db";
import { formatDuration } from "./format";
import type { SpecialReport } from "./insights";
import { formatMetric, type ReportQuery, SEGMENTS } from "./insightTypes";
import { thumbnailUrl, videoFiles } from "./videos";

export type Stretch = { from: number; to: number };
export type KeyMoments = {
  id: string;
  title: string;
  thumbnail: string;
  src: string;
  duration: number;
  curve: number[];
  typical: { low: number[]; high: number[] } | null;
  marked: boolean;
  held: number;
  against: "typical" | "above typical" | "below typical" | null;
  top: Stretch[];
  spikes: Stretch[];
  dips: Stretch[];
};
type Curve = Pick<KeyMoments, "id" | "title" | "thumbnail" | "src" | "duration" | "curve"> & { views: number };

const SIMILAR = 10;

export const VIEWERS: Record<Exclude<ReportQuery["segment"], "all">, Record<string, string>> = {
  loyalty: { fresh: "New viewers", casual: "Casual viewers", regular: "Regular viewers" },
  subscription: { subscribed: "Subscribers", unsubscribed: "Non-subscribers" },
  traffic: { organic: "Organic traffic", skippable: "Skippable video ads", display: "Display ads" },
};

export const loyaltyOf = (months: number) => (months > 5 ? "regular" : months ? "casual" : "fresh");

export const partAt = (seconds: number, duration: number) => Math.min(99, Math.floor((seconds / duration) * 100));

export const groupsOf = (view: Record<string, unknown>, paid = "display") => [
  view.source === "ad" ? paid : "organic",
  view.subscribed ? "subscribed" : "unsubscribed",
  loyaltyOf(Number(view.months)),
];

// Counts the hundredths of a video someone played, in total and for the groups of viewers they belong to.
export function played(videoId: string, groups: string[], parts: number[], starts: number[]): InStatement[] {
  if (!parts.length) return [];
  const list = JSON.stringify(parts);
  return [
    {
      sql: `insert into retention (video_id, bucket, count, started)
            select ?, p.value, count(*), (select count(*) from json_each(?) s where s.value = p.value) from json_each(?) p group by p.value
            on conflict (video_id, bucket) do update set count = count + excluded.count, started = started + excluded.started`,
      args: [videoId, JSON.stringify(starts), list],
    },
    {
      sql: `insert into retention_by (video_id, segment, bucket, count)
            select ?, g.value, p.value, count(*) from json_each(?) g, json_each(?) p group by g.value, p.value
            on conflict (video_id, segment, bucket) do update set count = count + excluded.count`,
      args: [videoId, JSON.stringify(groups), list],
    },
  ];
}

export function average(list: number[], at: number, radius: number) {
  const near = list.slice(Math.max(0, at - radius), at + radius + 1);
  return near.reduce((sum, n) => sum + n, 0) / near.length;
}

export const share = (counts: number[]) => counts.map((n) => Math.min(1.2, n / Math.max(1, counts[0] || Math.max(...counts))));

export async function curves(where: string, args: InValue[], limit: number) {
  const { rows } = await run(
    `with picked as (select v.id, v.title, v.updated_at, v.edited_at, v.duration, v.published_at from videos v where v.duration > 0 and ${where} order by v.published_at desc limit ${limit})
     select p.*, r.bucket, r.count from picked p join retention r on r.video_id = p.id order by p.published_at desc, p.id`,
    args,
  );
  const found = new Map<string, Curve>();
  for (const r of rows) {
    const id = r.id as string;
    if (!found.has(id)) {
      found.set(id, { id, title: r.title as string, thumbnail: thumbnailUrl(id, r.updated_at, "mqdefault"), src: videoFiles(r).hls, duration: Number(r.duration), curve: Array<number>(100).fill(0), views: 0 });
    }
    found.get(id)!.curve[Number(r.bucket)] = Number(r.count);
  }
  return [...found.values()].map((v) => ({ ...v, curve: share(v.curve), views: v.curve[0] }));
}

const latest = (channelId: string, short: boolean) => curves("v.channel_id = ? and v.is_short = ? and v.visibility = 'public'", [channelId, Number(short)], 50);

export const atSecond = (list: number[], seconds: number, duration: number) => {
  const at = Math.min(99, (seconds / duration) * 99);
  const before = list[Math.floor(at)];
  return before + (list[Math.ceil(at)] - before) * (at % 1);
};

function stretches(on: (part: number) => boolean) {
  const out: Stretch[] = [];
  for (let b = 3; b < 97; b++) {
    const last = out.at(-1);
    if (!on(b)) continue;
    if (last?.to === b - 1) last.to = b;
    else out.push({ from: b, to: b });
  }
  return out;
}

const strongest = (list: Stretch[], score: (s: Stretch) => number) =>
  list
    .toSorted((a, b) => score(b) - score(a))
    .slice(0, 3)
    .sort((a, b) => a.from - b.from);

// Spikes and dips stand out from the middle value of the parts around them. Top moments are where the line stays flat.
export function findMoments(curve: number[]) {
  const line = curve.map((_, b) => average(curve, b, 1));
  const pull = line.map((n, b) => {
    const radius = Math.min(8, b, 99 - b);
    return n / (line.slice(b - radius, b + radius + 1).sort((x, y) => x - y)[radius] || 1);
  });
  const peak = (s: Stretch) => Math.max(...pull.slice(s.from, s.to + 1));
  const low = (s: Stretch) => -Math.min(...pull.slice(s.from, s.to + 1));
  const spikes = stretches((b) => pull[b] > 1.04).filter((s) => peak(s) >= 1.08);
  const near = (s: Stretch, gap: number) => spikes.some((x) => s.from <= x.to + gap && s.to >= x.from - gap);
  const dips = stretches((b) => pull[b] < 0.97).filter((s) => low(s) >= -0.93 && !near(s, 4));
  const flat = stretches((b) => {
    const lost = 1 - line[b + 2] / (line[b - 2] || 1);
    return lost > -0.03 && lost < 0.015 && ![...spikes, ...dips].some((s) => b >= s.from - 1 && b <= s.to + 1);
  }).filter((s) => s.to - s.from > 2);
  return { top: strongest(flat, (s) => s.to - s.from), spikes: strongest(spikes, peak), dips: strongest(dips, low) };
}

function keyMoments({ views, ...video }: Curve, channel: Curve[]): KeyMoments {
  const { id, curve, duration } = video;
  const similar = channel.filter((v) => v.id !== id && v.duration >= duration / 3 && v.duration <= duration * 3).slice(0, SIMILAR);
  const ranked = curve.map((_, b) => similar.map((v) => v.curve[b]).sort((x, y) => x - y));
  const last = similar.length - 1;
  const typical = similar.length < 3 ? null : { low: ranked.map((r) => r[Math.floor(last * 0.25)]), high: ranked.map((r) => r[Math.ceil(last * 0.75)]) };
  const held = Math.min(1, atSecond(curve, 30, duration));
  const marked = views >= 100 && duration >= 60;
  return {
    ...video,
    curve: curve.map((n) => n * 100),
    typical: typical && { low: typical.low.map((n) => n * 100), high: typical.high.map((n) => n * 100) },
    marked,
    held,
    against: typical && (held > atSecond(typical.high, 30, duration) ? "above typical" : held < atSecond(typical.low, 30, duration) ? "below typical" : "typical"),
    ...(marked ? findMoments(curve) : { top: [], spikes: [], dips: [] }),
  };
}

export async function videoMoments(id: string, channelId: string, short: boolean) {
  const [[video], channel] = await Promise.all([curves("v.id = ?", [id], 1), latest(channelId, short)]);
  return video ? keyMoments(video, channel) : null;
}

export async function latestMoments(channelId: string) {
  const channel = await latest(channelId, false);
  return channel
    .slice(0, SIMILAR)
    .map((v) => keyMoments(v, channel))
    .filter((v) => v.marked);
}

type ReportVideo = { key: string; label: string; thumbnail: string; short: boolean; views: number; average: number; duration: number };

export const partOf = ({ average, duration }: { average: number; duration: number }) => (duration ? `${Math.min(100, (average / duration) * 100).toFixed(1)}%` : "–");

export async function videoRetention(video: ReportVideo | undefined, channelId: string, { view, segment }: Pick<ReportQuery, "view" | "segment">): Promise<SpecialReport> {
  const time = (part: number) => formatDuration((part / 99) * (video?.duration ?? 0));
  const labels = Array.from({ length: 100 }, (_, i) => time(i));
  const percent = (n: number) => `${(n * 100).toFixed(1)}%`;
  if (!video) return { name: "Content", unit: "percent", labels, series: [], columns: [], rows: [] };
  const { key: id, label, thumbnail, duration, short } = video;
  const row = (cells: string[]) => [{ key: id, label, thumbnail, duration, short, cells }];
  if (view === "activity") {
    const { rows } = await run("select bucket, count, started from retention where video_id = ?", [id]);
    const [count, started] = ["count", "started"].map((key) => labels.map((_, b) => Number(rows.find((r) => r.bucket === b)?.[key] ?? 0)));
    const stopped = count.map((n, b) => Math.max(0, n - (count[b + 1] ?? 0) + (started[b + 1] ?? 0)));
    return {
      name: "Part of the video",
      unit: "count",
      labels,
      series: [
        { key: "views", label: "Views", values: count },
        { key: "started", label: "Started watching", values: started },
        { key: "stopped", label: "Stopped watching", values: stopped },
      ],
      columns: ["Views", "Started watching", "Stopped watching"],
      rows: labels.map((l, b) => ({ key: String(b), label: b < 99 ? `${l} – ${time(b + 1)}` : l, cells: [count, started, stopped].map((list) => list[b].toLocaleString("en-US")) })),
    };
  }
  if (view === "relative") {
    const [[one], others] = await Promise.all([curves("v.id = ?", [id], 1), curves("v.id != ? and v.is_short = ? and v.visibility = 'public' and v.duration between ? and ?", [id, Number(short), duration / 3, duration * 3], 200)]);
    const ranks = one && others.length ? one.curve.map((n, b) => (others.filter((o) => average(o.curve, b, 1) < average(one.curve, b, 1)).length / others.length) * 100) : [];
    return {
      name: "Content",
      unit: "percent",
      labels,
      series: ranks.length ? [{ key: id, label: "Better than", values: ranks }] : [],
      columns: ["Compared to similar videos", "Similar videos"],
      rows: row([ranks.length ? `Better than ${Math.round(ranks.reduce((a, b) => a + b, 0) / 100)}%` : "–", others.length.toLocaleString("en-US")]),
    };
  }
  if (segment === "all") {
    const moments = await videoMoments(id, channelId, Boolean(short));
    return {
      name: "Content",
      unit: "percent",
      labels,
      typical: moments?.typical,
      series: moments ? [{ key: id, label, values: moments.curve }] : [],
      columns: ["Average view duration", "Average percentage viewed", "Views"],
      rows: row([formatMetric("average", video.average), partOf(video), video.views.toLocaleString("en-US")]),
    };
  }
  const { rows } = await run("select segment, bucket, count from retention_by where video_id = ?", [id]);
  const groups = Object.entries(VIEWERS[segment]).flatMap(([key, name]) => {
    const counts = Array<number>(100).fill(0);
    for (const r of rows) if (r.segment === key) counts[Number(r.bucket)] = Number(r.count);
    return counts.some(Boolean) ? [{ key, label: name, counts, curve: share(counts) }] : [];
  });
  return {
    name: SEGMENTS[segment],
    unit: "percent",
    labels,
    series: groups.map(({ key, label, curve }) => ({ key, label, values: curve.map((n) => n * 100) })),
    columns: ["Views", "Average percentage viewed", ...(duration > 30 ? ["Still watching at 0:30"] : [])],
    rows: groups.map(({ key, label, counts, curve }) => ({
      key,
      label,
      cells: [counts[0].toLocaleString("en-US"), percent(Math.min(1, average(curve, 50, 50))), ...(duration > 30 ? [percent(Math.min(1, atSecond(curve, 30, duration)))] : [])],
    })),
  };
}
