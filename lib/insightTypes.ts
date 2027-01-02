import { formatDuration } from "./format";

export const DIMENSIONS = {
  content: "Content",
  source: "Traffic source",
  detail: "Traffic source detail",
  geography: "Geography",
  age: "Viewer age",
  gender: "Viewer gender",
  date: "Date",
  subscription: "Subscription status",
  loyalty: "New, casual, and regular viewers",
  type: "Content type",
  playlist: "Playlist",
  device: "Device type",
  os: "Operating system",
  subtitles: "Subtitles and CC",
  money: "Revenue source",
  adType: "Ad type",
  transaction: "Transaction type",
} as const;

export type Dimension = keyof typeof DIMENSIONS;

export const DETAILED: Record<string, string> = { search: "YouTube search term", external: "External source", suggested: "Video", endscreen: "Video", card: "Video", playlist: "Playlist" };

export const METRICS = {
  views: { label: "Views", group: "Overview" },
  engaged: { label: "Engaged views", group: "Overview" },
  hours: { label: "Watch time (hours)", group: "Overview" },
  subscribers: { label: "Subscribers", group: "Overview" },
  average: { label: "Average view duration", group: "Overview" },
  percentage: { label: "Average percentage viewed", group: "Overview" },
  impressions: { label: "Impressions", group: "Reach" },
  ctr: { label: "Impressions click-through rate", group: "Reach" },
  viewers: { label: "Unique viewers", group: "Reach" },
  stayed: { label: "Stayed to watch", group: "Reach" },
  likes: { label: "Likes", group: "Interactions" },
  dislikes: { label: "Dislikes", group: "Interactions" },
  liked: { label: "Likes (vs. dislikes)", group: "Interactions" },
  shares: { label: "Shares", group: "Interactions" },
  comments: { label: "Comments added", group: "Interactions" },
  subsGained: { label: "Subscribers gained", group: "Interactions" },
  subsLost: { label: "Subscribers lost", group: "Interactions" },
  revenue: { label: "Estimated revenue", group: "Revenue" },
  rpm: { label: "RPM", group: "Revenue" },
  cpm: { label: "CPM", group: "Revenue" },
  playbackCpm: { label: "Playback-based CPM", group: "Revenue" },
  playbacks: { label: "Estimated monetized playbacks", group: "Revenue" },
  adImpressions: { label: "Ad impressions", group: "Revenue" },
  adRevenue: { label: "Estimated ad revenue", group: "Revenue" },
  watchAds: { label: "Watch Page ad revenue", group: "Revenue" },
  shortsAds: { label: "Shorts Feed ad revenue", group: "Revenue" },
  memberRevenue: { label: "Memberships revenue", group: "Revenue" },
  supers: { label: "Supers revenue", group: "Revenue" },
  sold: { label: "Transactions revenue", group: "Revenue" },
  transactions: { label: "Transactions", group: "Revenue" },
  members: { label: "Total members", group: "Members" },
  active: { label: "Active members", group: "Members" },
  gained: { label: "Members gained", group: "Members" },
  canceled: { label: "Members canceled", group: "Members" },
  lost: { label: "Members lost", group: "Members" },
  productClicks: { label: "Product clicks", group: "Shopping" },
  premiumViews: { label: "YouTube Premium views", group: "Premium" },
  premiumHours: { label: "YouTube Premium watch time (hours)", group: "Premium" },
  listViews: { label: "Views from playlist", group: "Playlists" },
  listHours: { label: "Playlist watch time (hours)", group: "Playlists" },
  listAverage: { label: "Playlist average view duration", group: "Playlists" },
  listSaves: { label: "Playlist saves", group: "Playlists" },
  concurrent: { label: "Average concurrent viewers", group: "Live" },
  peak: { label: "Peak concurrent viewers", group: "Live" },
  postImpressions: { label: "Post impressions", group: "Posts" },
  postLikes: { label: "Post likes", group: "Posts" },
  postSubscribers: { label: "Post subscribers", group: "Posts" },
  clipsMade: { label: "Clips created", group: "Clips" },
  clipViews: { label: "Clip views", group: "Clips" },
  cardsShown: { label: "Cards shown", group: "Cards" },
  cardClicks: { label: "Card clicks", group: "Cards" },
  cardRate: { label: "Clicks per card shown", group: "Cards" },
  teasersShown: { label: "Card teasers shown", group: "Cards" },
  teaserClicks: { label: "Card teaser clicks", group: "Cards" },
  teaserRate: { label: "Clicks per card teaser shown", group: "Cards" },
  endShown: { label: "End screen elements shown", group: "End screens" },
  endClicks: { label: "End screen element clicks", group: "End screens" },
  endRate: { label: "Clicks per end screen element shown", group: "End screens" },
} as const;

export type Metric = keyof typeof METRICS;
export const METRIC_KEYS = Object.keys(METRICS) as Metric[];
export const MONEY_METRICS = METRIC_KEYS.filter((m) => METRICS[m].group === "Revenue");
export const CENTS = MONEY_METRICS.filter((m) => !["playbacks", "adImpressions", "transactions"].includes(m));
export const MONEY_COLUMNS = { money: ["revenue"], adType: ["adRevenue", "cpm", "adImpressions"], transaction: ["supers", "transactions"] } satisfies Partial<Record<Dimension, Metric[]>>;
export type MoneyDimension = keyof typeof MONEY_COLUMNS;
export const isMoney = (by: Dimension | null): by is MoneyDimension => by !== null && by in MONEY_COLUMNS;

export const GRAINS = { day: "Daily", week: "Weekly", month: "Monthly", year: "Yearly" } as const;
export type Grain = keyof typeof GRAINS;

export const CHARTS = { line: "Line chart", bar: "Bar chart" } as const;
export type Chart = keyof typeof CHARTS;

export const SPECIALS = {
  demographics: "Audience by age and gender",
  retention: "Audience retention",
  first24: "First 24 hours of video performance",
  realtime: "Real-time performance",
} as const;
export type Special = keyof typeof SPECIALS;

export const RETENTION = { absolute: "Audience retention", relative: "Compared to similar videos", activity: "Detailed activity" } as const;
export const SEGMENTS = { all: "All viewers", loyalty: "New, casual, and regular viewers", subscription: "Subscribers and non-subscribers", traffic: "Organic and paid traffic" } as const;

export const FILTERS = ["geography", "source", "subscription", "loyalty", "type", "device", "os", "subtitles", "age", "gender"] as const;
export type FilterKey = (typeof FILTERS)[number];

export const PERIODS = { "7": "Last 7 days", "28": "Last 28 days", "90": "Last 90 days", "365": "Last 365 days", lifetime: "Lifetime" } as const;

export type Sort = Metric | "name" | "duration" | "published";

export type ReportQuery = {
  entity: string;
  by: Dimension;
  period: string;
  vs: string | null;
  metric: Metric;
  columns: Metric[];
  grain: Grain;
  chart: Chart | "none";
  sort: Sort;
  up: boolean;
  filters: Partial<Record<FilterKey, string>>;
  special: Special | null;
  view: keyof typeof RETENTION;
  segment: keyof typeof SEGMENTS;
};

export const dimensionName = ({ by, filters }: ReportQuery) => (by === "detail" && DETAILED[filters.source ?? ""]) || DIMENSIONS[by];

const COLUMNS: Metric[] = ["views", "hours", "average", "impressions", "ctr"];
export const isMetric = (v: unknown): v is Metric => typeof v === "string" && v in METRICS;
const oneOf = <T extends string>(v: unknown, map: Record<T, unknown>, fallback: T) => (typeof v === "string" && Object.hasOwn(map, v) ? (v as T) : fallback);

export const isPeriod = (p: string) => p in PERIODS || /^20\d\d(-(0[1-9]|1[0-2]))?$/.test(p) || /^20\d\d-\d\d-\d\d\.\.20\d\d-\d\d-\d\d$/.test(p);
const isEntity = (e: string) => e === "channel" || /^(video|group|playlist):[\w-]{6,40}$/.test(e);

const columnsOf = (by: Dimension): Metric[] => (isMoney(by) ? MONEY_COLUMNS[by] : COLUMNS);
const defaultSort = (by: Dimension) => (by === "date" ? "name" : columnsOf(by)[0]);

export const switchTo = (by: Dimension, from: Dimension): Partial<ReportQuery> => ({
  by,
  sort: defaultSort(by),
  up: false,
  ...((isMoney(by) || isMoney(from)) && { metric: columnsOf(by)[0], columns: columnsOf(by) }),
  ...(isMoney(by) && { filters: {} }),
});

export function parseReport(params: Record<string, string | string[] | undefined>): ReportQuery {
  const get = (key: string) => (typeof params[key] === "string" ? (params[key] as string) : "");
  const columns = [...new Set(get("columns").split(",").filter(isMetric))];
  const entity = isEntity(get("entity")) ? get("entity") : "channel";
  const by = oneOf<Dimension>(get("by"), DIMENSIONS, entity.startsWith("video") ? "source" : "content");
  const vs = get("vs");
  const sort = get("sort");
  return {
    entity,
    by,
    period: isPeriod(get("period")) ? get("period") : "28",
    vs: vs === "previous" || (isEntity(vs) && vs !== entity) ? vs : null,
    metric: isMetric(get("metric")) ? (get("metric") as Metric) : columnsOf(by)[0],
    columns: columns.length ? columns : columnsOf(by),
    grain: oneOf<Grain>(get("grain"), GRAINS, "day"),
    chart: get("chart") === "none" ? "none" : oneOf<Chart>(get("chart"), CHARTS, "line"),
    sort: isMetric(sort) || sort === "name" || (by === "content" && (sort === "duration" || sort === "published")) ? sort : defaultSort(by),
    up: get("up") === "1",
    filters: Object.fromEntries(FILTERS.filter((f) => get(`f.${f}`)).map((f) => [f, get(`f.${f}`).slice(0, 40)])),
    special: get("special") ? oneOf<Special>(get("special"), SPECIALS, "demographics") : null,
    view: oneOf<ReportQuery["view"]>(get("view"), RETENTION, "absolute"),
    segment: oneOf<ReportQuery["segment"]>(get("segment"), SEGMENTS, "all"),
  };
}

export function reportParams(q: ReportQuery) {
  const base = parseReport({ entity: q.entity });
  const out = new URLSearchParams();
  const put = (key: string, value: string | null, fallback: string | null) => value != null && value !== fallback && out.set(key, value);
  put("entity", q.entity, "channel");
  put("special", q.special, null);
  put("view", q.view, base.view);
  put("segment", q.segment, base.segment);
  put("by", q.by, base.by);
  put("period", q.period, base.period);
  put("vs", q.vs, null);
  put("metric", q.metric, base.metric);
  put("columns", q.columns.join(","), base.columns.join(","));
  put("grain", q.grain, base.grain);
  put("chart", q.chart, base.chart);
  put("sort", q.sort, defaultSort(q.by));
  put("up", q.up ? "1" : null, null);
  for (const [key, value] of Object.entries(q.filters)) out.set(`f.${key}`, value);
  return out.toString();
}

export const reportHref = (q: Partial<ReportQuery> = {}) => {
  const params = reportParams({ ...parseReport({ entity: q.entity, by: q.by }), ...q });
  return `/studio/analytics/advanced${params ? `?${params}` : ""}`;
};

const BY_SOURCE: Metric[] = ["views", "engaged", "hours", "average", "percentage", "viewers", "stayed", "premiumViews", "premiumHours", "impressions", "ctr"];

export function metricHref(metric: Metric, q: Partial<ReportQuery>) {
  const columns = q.columns ?? COLUMNS;
  const byDate = ["Members", "Posts"].includes(METRICS[metric].group) || ["memberRevenue", "sold"].includes(metric) || (q.entity?.startsWith("video") && !BY_SOURCE.includes(metric));
  return reportHref({ ...q, metric, columns: columns.includes(metric) ? columns : [metric, ...columns], ...(byDate && { by: "date", sort: "name" }) });
}

export const TIMES: Metric[] = ["average", "listAverage"];
export const HOURS: Metric[] = ["hours", "listHours", "premiumHours"];
export const PERCENTS: Metric[] = ["percentage", "ctr", "stayed", "liked", "cardRate", "teaserRate", "endRate"];
export const RATES: Metric[] = [...PERCENTS, ...TIMES, "rpm", "cpm", "playbackCpm", "members", "active", "concurrent", "peak"];
const USD = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function formatMetric(metric: Metric, value: number | null | undefined) {
  if (value == null) return "–";
  if (TIMES.includes(metric)) return formatDuration(value);
  if (PERCENTS.includes(metric)) return `${value.toFixed(1)}%`;
  if (CENTS.includes(metric)) return USD.format(value / 100);
  if (HOURS.includes(metric)) return value.toLocaleString("en-US", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  return Math.round(value).toLocaleString("en-US");
}

const compact = (n: number) => (Math.abs(n) >= 10_000 ? `${Math.round(n / 100) / 10}K`.replace(".0K", "K") : Math.round(n * 10) / 10 + "");

export function formatTick(metric: Metric, value: number) {
  if (TIMES.includes(metric)) return formatDuration(value);
  if (PERCENTS.includes(metric)) return `${Math.round(value * 10) / 10}%`;
  if (CENTS.includes(metric)) return value >= 1000 ? `$${compact(value / 100)}` : USD.format(value / 100);
  return compact(value);
}

const SHORT = new Intl.NumberFormat("en-US", { notation: "compact", minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const shortMetric = (metric: Metric, value: number | null | undefined) =>
  value != null && Math.abs(value) >= 1000 && !TIMES.includes(metric) && !CENTS.includes(metric) ? SHORT.format(value) : formatMetric(metric, value);

export type Period = { period: string; from: number; to: number; days: number; text: string };
export type Range = { low: number; high: number };
export type Compared = { tone: "up" | "same" | "down"; note: string };

export function compare(metric: Metric, value: number, usual: Range | null | undefined, before: number | null | undefined, days: number): Compared | null {
  const range = usual ?? (before == null ? null : { low: before, high: before });
  if (!range) return null;
  const than = usual ? "usual" : `previous ${days} days`;
  const gap = value > range.high ? value - range.high : value < range.low ? range.low - value : 0;
  const amount = shortMetric(metric, gap);
  if (amount === shortMetric(metric, 0)) return { tone: "same", note: usual ? "About the same as usual" : `Same as ${than}` };
  return { tone: value > range.high ? "up" : "down", note: `${amount} ${value > range.high ? "more" : "less"} than ${than}` };
}

const day = (iso: string) => new Date(`${iso}T00:00:00`);

export function bucketLabel(iso: string, grain: Grain, long = false) {
  const d = day(iso);
  if (grain === "year") return String(d.getFullYear());
  if (grain === "month") return d.toLocaleDateString("en-US", { month: long ? "long" : "short", year: "numeric" });
  const text = d.toLocaleDateString("en-US", { ...(long && { weekday: "short" }), month: "short", day: "numeric", year: "numeric" });
  return grain === "week" && long ? `Week of ${text.replace(/^\w+, /, "")}` : text;
}

export function periodLabel(period: string) {
  if (period in PERIODS) return PERIODS[period as keyof typeof PERIODS];
  if (/^\d{4}$/.test(period)) return period;
  if (/^\d{4}-\d\d$/.test(period)) return day(`${period}-01`).toLocaleDateString("en-US", { month: "long", year: "numeric" });
  return "Custom";
}

export function periodPhrase(period: string) {
  if (period === "lifetime") return "so far";
  if (period.includes("..")) return "in this period";
  return period in PERIODS ? `in the last ${period} days` : `in ${periodLabel(period)}`;
}
