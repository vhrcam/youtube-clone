import "server-only";
import type { Unit } from "@/components/studio/TrendChart";
import { access } from "./access";
import { type Scope, scopeOf, SOURCE_LABELS, TYPE, WHO } from "./analytics";
import { type Groups, viewerGroups } from "./audience";
import { placeholders, run } from "./db";
import { formatDate } from "./format";
import { bucketLabel, CENTS, compare, DETAILED, type Dimension, FILTERS, type FilterKey, formatMetric, type Grain, HOURS, isMetric, isMoney, type Metric, METRIC_KEYS, METRICS, MONEY_COLUMNS, MONEY_METRICS, type MoneyDimension, parseReport, PERCENTS, type Period, type Range as Usual, RATES, type ReportQuery, shortMetric, type Special, TIMES } from "./insightTypes";
import { languageName } from "./languages";
import { memberHistory, membershipsOpen } from "./memberships";
import { isPartner } from "./partner";
import { COUNTED } from "./playlists";
import { regionName } from "./regions";
import { curves, type KeyMoments, partOf, videoRetention, VIEWERS } from "./retention";
import { addUp, adTypes, ledger, salesByKind } from "./revenue";
import { studioPlaylists } from "./studioPlaylists";
import { thumbnailUrl } from "./videos";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const VIEW_METRICS: Metric[] = ["views", "engaged", "hours", "average", "percentage", "viewers", "stayed", "premiumViews", "premiumHours"];
const ADDITIVE = METRIC_KEYS.filter((m) => !RATES.includes(m));
const LIST_METRICS: Metric[] = ["listViews", "listHours", "listAverage"];
const MEMBER_METRICS: Metric[] = ["members", "active", "gained", "canceled", "lost"];
const SUBSCRIBER_METRICS: Metric[] = ["subscribers", "subsGained", "subsLost"];
const POSTS = {
  postImpressions: "select i.day at, i.count n from post_impressions i join posts p on p.id = i.post_id where p.channel_id = ?",
  postLikes: "select r.created_at at, 1 n from post_reactions r join posts p on p.id = r.post_id where p.channel_id = ? and r.value = 1",
  postSubscribers: "select day at, gained n from subscriber_days where channel_id = ? and page like 'post:%'",
} satisfies Partial<Record<Metric, string>>;
const VIDEO = "join videos v on v.id = x.video_id";
const counted = (kind: string, column: "shown" | "clicked") => `sum(x.${column} * (substr(x.element_id, 1, instr(x.element_id, ':')) = '${kind}'))`;
const rate = (kind: string) => `100.0 * ${counted(kind, "clicked")} / nullif(${counted(kind, "shown")}, 0)`;
const ELEMENTS = {
  shares: counted("share:", "clicked"),
  productClicks: counted("product:", "clicked"),
  clipViews: counted("clip:", "shown"),
  cardsShown: counted("card:", "shown"),
  cardClicks: counted("card:", "clicked"),
  cardRate: rate("card:"),
  teasersShown: counted("teaser:", "shown"),
  teaserClicks: counted("teaser:", "clicked"),
  teaserRate: rate("teaser:"),
  endShown: counted("", "shown"),
  endClicks: counted("", "clicked"),
  endRate: rate(""),
} satisfies Partial<Record<Metric, string>>;
const FROM = `case when s.page like 'post:%' then 'post' when v.id is null then 'other' else ${TYPE} end`;
const ENGAGED = "vv.watch_seconds >= 3";
const TYPES: Record<string, string> = { video: "Videos", short: "Shorts", live: "Live streams", post: "Posts", other: "Others" };
const GENDERS: Record<string, string> = { male: "Male", female: "Female", unknown: "User-specified" };

export type Values = Partial<Record<Metric, number | null>>;
export type ReportRow = { key: string; label: string; duration?: number; published?: number; thumbnail?: string; short?: boolean; values: Values; before?: Values; series: (number | null)[] };
export type Report = {
  metric: Metric;
  text: string;
  beforeText: string | null;
  buckets: string[];
  beforeBuckets: string[];
  total: { values: Values; before: Values | null; series: (number | null)[]; beforeSeries: (number | null)[] };
  rows: ReportRow[];
  available: Record<Metric, boolean>;
  partner: boolean;
};
export type SpecialReport = {
  name: string;
  unit: "percent" | "count";
  labels: string[];
  typical?: KeyMoments["typical"];
  series: { key: string; label: string; values: number[] }[];
  columns: string[];
  rows: { key: string; label: string; duration?: number; thumbnail?: string; short?: boolean; cells: string[] }[];
};

type Range = { from: number; to: number };
type Context = Range & Required<Scope> & { partner: boolean; members: boolean; filters: ReportQuery["filters"] };
type Cells = Map<string, Map<string, Values>>;

const KEYS: Record<Exclude<Dimension, "date" | MoneyDimension>, string> = {
  content: "v.id",
  source: "coalesce(vv.source, 'direct')",
  detail: "case when vv.source in ('suggested', 'endscreen', 'card') then 'V:' || vv.detail when vv.source = 'playlist' then 'L:' || vv.list_id else vv.detail end",
  geography: "coalesce(vv.country, '')",
  age: "coalesce(vv.age, '')",
  gender: "coalesce(vv.gender, 'unknown')",
  subscription: "cast(coalesce(vv.subscribed, 0) as text)",
  loyalty: "case when vv.months > 5 then 'regular' when vv.months > 0 then 'casual' else 'fresh' end",
  type: TYPE,
  playlist: "vv.list_id",
  device: "coalesce(vv.device, '')",
  os: "coalesce(vv.os, '')",
  subtitles: "coalesce(vv.subtitles, '')",
};

const MONEY: Record<MoneyDimension, Record<string, string>> = {
  money: { watch: "Watch Page ads", shorts: "Shorts Feed ads", members: "Memberships", supers: "Supers" },
  adType: { skippable: "Skippable video ads", fixed: "Non-skippable video ads", bumper: "Bumper ads", shorts: "Shorts Feed ads" },
  transaction: { super_chat: "Super Chat", super_sticker: "Super Stickers", super_thanks: "Super Thanks" },
};

export function labelFor(dimension: Exclude<Dimension, "date" | "content" | "playlist" | "detail">, key: string) {
  if (isMoney(dimension)) return MONEY[dimension][key];
  if (dimension === "source") return SOURCE_LABELS[key] ?? "Other YouTube features";
  if (dimension === "geography") return key ? regionName(key) : "Unknown region";
  if (dimension === "age") return key === "under 18" ? "13–17 years" : key ? `${key.replace("-", "–")} years` : "Unknown";
  if (dimension === "gender") return GENDERS[key] ?? "User-specified";
  if (dimension === "subscription") return key === "1" ? "Subscribed" : "Not subscribed";
  if (dimension === "loyalty") return VIEWERS.loyalty[key];
  if (dimension === "type") return TYPES[key] ?? key;
  if (dimension === "subtitles") return key ? languageName(key) : "No subtitles/CC";
  return key || "Unknown";
}

const local = (column: string) => `${column} / 1000, 'unixepoch', 'localtime'`;
const FORMATS = { day: "%Y-%m-%d", month: "%Y-%m-01", year: "%Y-01-01" };
const bucketOf = (grain: Grain, column: string) => (grain === "week" ? `date(${local(column)}, '-6 days', 'weekday 0')` : `strftime('${FORMATS[grain]}', ${local(column)})`);

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const shift = (ms: number, days: number) => {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime();
};
const daysBetween = (from: number, to: number) => Math.max(1, Math.round((shift(to - 1, 1) - from) / DAY));

function buckets({ from, to }: Range, grain: Grain) {
  const out: string[] = [];
  const d = new Date(from);
  let at = new Date(d.getFullYear(), grain === "year" ? 0 : d.getMonth(), grain === "day" ? d.getDate() : grain === "week" ? d.getDate() - d.getDay() : 1);
  while (at.getTime() < to) {
    out.push(iso(at));
    at = new Date(at.getFullYear() + (grain === "year" ? 1 : 0), at.getMonth() + (grain === "month" ? 1 : 0), at.getDate() + (grain === "day" ? 1 : grain === "week" ? 7 : 0));
  }
  return out;
}

function rangeOf(period: string, now: number, first: number): Range {
  if (/^\d+$/.test(period) && period.length < 4) return { from: shift(now, 1 - Number(period)), to: now };
  if (period === "lifetime") return { from: shift(first, 0), to: now };
  const [a, b] = period.split("..");
  const [year, month, day] = a.split("-").map(Number);
  if (b) {
    const end = b.split("-").map(Number);
    const from = new Date(year, month - 1, day).getTime();
    return { from, to: Math.max(from + 1, Math.min(now, new Date(end[0], end[1] - 1, end[2] + 1).getTime())) };
  }
  const from = new Date(year, (month || 1) - 1, 1);
  return { from: from.getTime(), to: Math.max(from.getTime() + 1, Math.min(now, new Date(month ? year : year + 1, month || 0, 1).getTime())) };
}

function previous(period: string, r: Range): Range | null {
  if (period === "lifetime") return null;
  const d = new Date(r.from);
  if (/^\d{4}$/.test(period)) return { from: new Date(d.getFullYear() - 1, 0, 1).getTime(), to: r.from };
  if (/^\d{4}-\d\d$/.test(period)) return { from: new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime(), to: r.from };
  return { from: shift(r.from, -daysBetween(r.from, r.to)), to: r.from };
}

const rangeText = ({ from, to }: Range) => {
  const [a, b] = [new Date(from), new Date(to - 1)];
  const sameYear = a.getFullYear() === b.getFullYear();
  if (iso(a) === iso(b)) return formatDate(from);
  return `${a.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(!sameYear && { year: "numeric" }) })} – ${formatDate(to - 1)}`;
};

// Views that started in a playlist, whoever owns the video.
function listScope({ entity, channelId }: Context): [string, string[]] {
  const [kind, id] = entity.split(":");
  return kind === "playlist" ? ["vv.list_id = ?", [id]] : ["vv.list_id in (select p.id from playlists p join channels o on o.user_id = p.user_id where o.id = ? and p.kind = 'custom')", [channelId]];
}

function filterSql(c: Context, over: Partial<Record<FilterKey, string>> = {}): [string, string[]] {
  const used = Object.entries(c.filters) as [FilterKey, string][];
  return [used.map(([key]) => ` and ${over[key] ?? KEYS[key]} = ?`).join(""), used.map(([, value]) => value)];
}

function works(metric: Metric, by: Dimension | null, c: Context) {
  const filters = Object.keys(c.filters);
  const only = (...dims: (Dimension | null)[]) => by === null || dims.includes(by);
  if (isMoney(by)) return c.partner && !filters.length && (MONEY_COLUMNS[by] as Metric[]).includes(metric);
  if (VIEW_METRICS.includes(metric)) return true;
  if (metric === "impressions" || metric === "ctr") return only("content", "source", "type", "date") && filters.every((f) => f === "source" || f === "type");
  if (SUBSCRIBER_METRICS.includes(metric)) return only("content", "type", "date") && !c.entity.startsWith("playlist:") && filters.every((f) => f === "type");
  if (MEMBER_METRICS.includes(metric)) return c.members && only("date") && c.entity === "channel" && !filters.length;
  if (MONEY_METRICS.includes(metric)) return c.partner && !filters.length && only("content", "date") && (by !== "content" || !["memberRevenue", "sold"].includes(metric));
  if (metric in POSTS) return c.entity === "channel" && only("date") && !filters.length;
  if (metric === "listSaves") return !filters.length && (c.entity.startsWith("playlist:") ? only("date") : c.entity === "channel" && only("playlist", "date"));
  if (LIST_METRICS.includes(metric)) return c.entity.startsWith("playlist:") ? by !== "playlist" : c.entity === "channel" && only("playlist", "date");
  return only("content", "type", "date") && filters.every((f) => f === "type");
}

async function measure(c: Context, by: Exclude<Dimension, "date"> | null, grain: Grain | null, wanted: Metric[]): Promise<Cells> {
  const cells: Cells = new Map();
  const add = (k: unknown, b: unknown, values: Values) => {
    const row = cells.get(String(k ?? "")) ?? new Map<string, Values>();
    cells.set(String(k ?? ""), row.set(String(b ?? ""), { ...row.get(String(b ?? "")), ...values }));
  };
  const need = new Set(wanted.filter((m) => works(m, by ?? (grain ? "date" : null), c) && (!by || works(m, by, c))));
  const has = (...metrics: Metric[]) => metrics.some((m) => need.has(m));
  const jobs: Promise<unknown>[] = [];
  if (has(...MONEY_METRICS)) jobs.push(earned(c, by, grain).then((list) => list.forEach((row) => add(...row))));
  if (isMoney(by)) return Promise.all(jobs).then(() => cells);
  const [scope, ids] = scopeOf(c);
  const span = [c.from, c.to];
  const at = (column: string) => (grain ? bucketOf(grain, column) : "''");
  const key = (over: Partial<typeof KEYS> = {}) => (by ? (over[by] ?? KEYS[by]) : "''");

  if (has(...VIEW_METRICS)) {
    const [filters, values] = filterSql(c);
    jobs.push(
      run(
        `select ${key()} k, ${at("vv.created_at")} b, count(*) views, coalesce(sum(vv.watch_seconds), 0) seconds, sum(${ENGAGED}) engaged, avg(case when ${ENGAGED} then vv.watch_seconds end) average,
           avg(case when ${ENGAGED} and v.duration > 0 then min(1, vv.watch_seconds / v.duration) end) part, avg(case when v.is_short = 1 then ${ENGAGED} end) * 100 stayed, sum(vv.premium) premium, sum(vv.premium * vv.watch_seconds) paid${has("viewers") ? `, count(distinct ${WHO}) viewers` : ""}
         from video_views vv join videos v on v.id = vv.video_id
         where ${scope} and vv.created_at >= ? and vv.created_at < ?${by === "playlist" ? " and vv.list_id is not null" : ""}${filters} group by 1, 2`,
        [...ids, ...span, ...values],
      ).then(({ rows }) => {
        for (const r of rows) {
          add(r.k, r.b, { views: Number(r.views), engaged: Number(r.engaged), hours: Number(r.seconds) / 3600, average: Number(r.average ?? 0), percentage: Number(r.part ?? 0) * 100, stayed: r.stayed as number | null, premiumViews: Number(r.premium), premiumHours: Number(r.paid) / 3600, ...(has("viewers") && { viewers: Number(r.viewers) }) });
        }
      }),
    );
  }
  if (has(...LIST_METRICS)) {
    const [filters, values] = filterSql(c);
    const [lists, owner] = listScope(c);
    jobs.push(
      run(
        `select ${key()} k, ${at("vv.created_at")} b, count(*) views, coalesce(sum(vv.watch_seconds), 0) seconds from video_views vv join videos v on v.id = vv.video_id
         where ${lists} and ${COUNTED}${by === "content" ? " and v.channel_id = ?" : ""} and vv.created_at >= ? and vv.created_at < ?${filters} group by 1, 2`,
        [...owner, ...(by === "content" ? [c.channelId] : []), ...span, ...values],
      ).then(({ rows }) => {
        for (const r of rows) add(r.k, r.b, { listViews: Number(r.views), listHours: Number(r.seconds) / 3600, listAverage: Number(r.seconds) / Number(r.views) });
      }),
    );
  }
  if (has("impressions", "ctr")) {
    const [filters, values] = filterSql(c, { source: "i.source" });
    jobs.push(
      run(
        `select ${key({ source: "i.source" })} k, ${at("i.day")} b, sum(i.count) shown,
           sum((select count(*) from video_views w where w.video_id = i.video_id and w.source = i.source and w.created_at >= i.first_at and w.created_at < i.day + ${DAY})) clicks
         from impressions i join videos v on v.id = i.video_id where ${scope} and i.day >= ? and i.day < ?${filters} group by 1, 2`,
        [...ids, ...span, ...values],
      ).then(({ rows }) => {
        for (const r of rows) add(r.k, r.b, { impressions: Number(r.shown), ctr: Number(r.shown) ? Math.min(100, (Number(r.clicks) / Number(r.shown)) * 100) : null });
      }),
    );
  }
  const [typed, types] = filterSql(c);
  const tally = (metrics: Metric[], from: string, time: string, what: string) => {
    if (has(...metrics)) {
      jobs.push(
        run(`select ${key()} k, ${at(time)} b, ${what} from ${from} and ${scope} and ${time} >= ? and ${time} < ?${typed} group by 1, 2`, [...ids, ...span, ...types]).then(({ rows }) => rows.forEach(({ k, b, ...values }) => add(k, b, values as Values))),
      );
    }
  };
  tally(["comments"], `comments x ${VIDEO} where x.status = 'published'`, "x.created_at", "count(*) comments");
  tally(["likes", "dislikes", "liked"], `video_reactions x ${VIDEO} where x.value != 0`, "x.created_at", "sum(x.value = 1) likes, sum(x.value = -1) dislikes, avg(x.value = 1) * 100 liked");
  tally(Object.keys(ELEMENTS) as Metric[], `element_stats x ${VIDEO} where true`, "x.day", Object.entries(ELEMENTS).map(([m, sql]) => `${sql} ${m}`).join(", "));
  tally(["clipsMade"], `clips x ${VIDEO} where true`, "x.created_at", "count(*) clipsMade");
  tally(["concurrent", "peak"], "videos v left join live_samples x on x.video_id = v.id where v.live is not null", "v.live_started_at", "avg(x.viewers) concurrent, max(v.peak_viewers) peak");
  if (has(...SUBSCRIBER_METRICS)) {
    const [filters, values] = filterSql(c, { type: FROM });
    const whole = c.entity === "channel";
    jobs.push(
      run(
        `select ${key({ type: FROM })} k, ${at("s.day")} b, sum(s.gained - s.lost) subscribers, sum(s.gained) subsGained, sum(s.lost) subsLost from subscriber_days s left join videos v on v.id = s.page
         where s.channel_id = ?${whole ? "" : ` and ${scope}`} and s.day >= ? and s.day < ?${filters} group by 1, 2`,
        [c.channelId, ...(whole ? [] : ids), ...span, ...values],
      ).then(({ rows }) => rows.forEach(({ k, b, ...counts }) => add(k, b, counts as Values))),
    );
  }
  for (const [metric, from] of Object.entries(POSTS) as [keyof typeof POSTS, string][]) {
    if (has(metric)) jobs.push(run(`select ${at("x.at")} b, sum(x.n) n from (${from}) x where x.at >= ? and x.at < ? group by 1`, [c.channelId, ...span]).then(({ rows }) => rows.forEach((r) => add("", r.b, { [metric]: Number(r.n) }))));
  }
  if (has("listSaves")) {
    const [lists, owner] = listScope(c);
    jobs.push(
      run(`select ${key()} k, ${at("vv.saved_at")} b, count(*) listSaves from (select playlist_id list_id, saved_at from saved_playlists) vv where ${lists} and vv.saved_at >= ? and vv.saved_at < ? group by 1, 2`, [...owner, ...span]).then(({ rows }) =>
        rows.forEach((r) => add(r.k, r.b, { listSaves: Number(r.listSaves) })),
      ),
    );
  }
  if (has(...MEMBER_METRICS)) {
    const list = grain ? buckets(c, grain) : [""];
    const start = (i: number) => new Date(`${list[i]}T00:00:00`).getTime();
    const spans = list.map((key, i) => ({ key, from: i ? start(i) : c.from, to: i + 1 < list.length ? start(i + 1) : c.to }));
    jobs.push(memberHistory(c.channelId, spans).then((found) => found.forEach(({ key: b, ...values }) => add("", b, values))));
  }
  await Promise.all(jobs);
  return cells;
}

async function earned(c: Context, by: Dimension | null, grain: Grain | null): Promise<[key: string, bucket: string, values: Values][]> {
  const bucket = (day: string) => {
    const at = new Date(`${day}T00:00:00`).getTime();
    return grain ? buckets({ from: at, to: at + 1 }, grain)[0] : "";
  };
  const grouped = <T extends { day: string }, V>(rows: T[], name: (r: T) => string, values: (list: T[]) => V) =>
    [...Map.groupBy(rows, (r) => `${name(r)}|${bucket(r.day)}`)].map(([id, list]) => [...id.split("|"), values(list)] as [string, string, V]);
  if (by === "transaction") {
    const sold = (await salesByKind(c, c.from, c.to)).filter((r) => r.kind in MONEY.transaction);
    return grouped(sold, (r) => r.kind, (list) => ({ supers: list.reduce((n, r) => n + r.amount, 0), transactions: list.reduce((n, r) => n + r.count, 0) }));
  }
  const entries = await ledger(c, c.from, c.to);
  if (by === "adType") {
    const shorts = entries.filter((e) => e.shorts);
    return [
      ...grouped(await adTypes(c, c.from, c.to), (r) => r.type, (list) => {
        const m = addUp(list);
        return { adRevenue: m.watch, cpm: m.cpm, adImpressions: m.impressions };
      }),
      ...grouped(shorts, () => "shorts", (list) => ({ adRevenue: addUp(list).shorts, adImpressions: null })),
    ];
  }
  if (by === "money") {
    const parts = grouped(entries, () => "", addUp);
    const of = (key: string, amount: (m: ReturnType<typeof addUp>) => number) => parts.map(([, b, m]): [string, string, Values] => [key, b, { revenue: amount(m) }]).filter(([, , v]) => v.revenue);
    return [...of("watch", (m) => m.watch + m.watchPremium), ...of("shorts", (m) => m.shorts + m.shortsPremium), ...of("members", (m) => m.members), ...of("supers", (m) => m.supers)];
  }
  return grouped(by === "content" ? entries.filter((e) => e.video) : entries, (e) => (by === "content" ? e.video! : ""), (list) => {
    const { revenue, rpm, cpm, playbackCpm, playbacks, transactions, supers, ...m } = addUp(list);
    return {
      revenue, rpm, cpm, playbackCpm, playbacks, transactions, supers,
      adImpressions: m.impressions,
      adRevenue: m.watch + m.shorts,
      watchAds: m.watch + m.watchPremium,
      shortsAds: m.shorts + m.shortsPremium,
      memberRevenue: m.members,
      sold: m.members + supers,
    };
  });
}

const fill = (values: Values | undefined, columns: Metric[], ok: (m: Metric) => boolean): Values =>
  Object.fromEntries(columns.map((m) => [m, !ok(m) ? null : (values?.[m] ?? (ADDITIVE.includes(m) ? 0 : null))]));

const line = (cells: Map<string, Values> | undefined, list: string[], metric: Metric | null) => (metric ? list.map((b) => cells?.get(b)?.[metric] ?? (ADDITIVE.includes(metric) ? 0 : null)) : []);

async function describe(by: Dimension, keys: string[], grain: Grain, channelId: string): Promise<Map<string, Omit<ReportRow, "key" | "values" | "series">>> {
  if (by === "date") return new Map(keys.map((k) => [k, { label: bucketLabel(k, grain, true) }]));
  if (by === "detail") {
    const named = async (kind: Dimension, prefix: string) => {
      const own = keys.filter((k) => k.startsWith(prefix));
      const names = await describe(kind, own.map((k) => k.slice(prefix.length)), grain, channelId);
      return own.map((k) => [k, names.get(k.slice(prefix.length)) ?? { label: "Private or deleted video" }] as const);
    };
    const [videos, lists] = await Promise.all([named("content", "V:"), named("playlist", "L:")]);
    return new Map([...keys.map((k) => [k, { label: k || "Other" }] as const), ...videos, ...lists]);
  }
  if (by === "content") {
    const { rows } = keys.length
      ? await run(`select id, title, updated_at, duration, is_short, published_at from videos where (visibility = 'public' or channel_id = ?) and id in (${placeholders(keys.length)})`, [channelId, ...keys])
      : { rows: [] };
    return new Map(
      rows.map((v) => [
        v.id as string,
        {
          label: v.title as string,
          duration: Number(v.duration),
          published: Number(v.published_at ?? 0),
          thumbnail: thumbnailUrl(v.id as string, v.updated_at, "mqdefault"),
          short: Boolean(v.is_short),
        },
      ]),
    );
  }
  if (by === "playlist") {
    const { rows } = keys.length ? await run(`select id, title from playlists where kind = 'custom' and (visibility != 'private' or user_id = (select user_id from channels where id = ?)) and id in (${placeholders(keys.length)})`, [channelId, ...keys]) : { rows: [] };
    const titles = new Map(rows.map((p) => [p.id as string, p.title as string]));
    return new Map(keys.map((k) => [k, { label: titles.get(k) ?? (k.startsWith("RD") ? "Mix" : k.startsWith("OL") ? "Chart" : k === "LL" ? "Liked videos" : "Private playlist") }]));
  }
  return new Map(keys.map((k) => [k, { label: labelFor(by, k) }]));
}

export async function insightEntities(channelId: string, ownerId: string) {
  const [videos, groups, playlists] = await Promise.all([
    run("select id, title, updated_at, is_short, published_at from videos where channel_id = ? and status = 'ready' order by coalesce(published_at, created_at) desc limit 500", [channelId]),
    run("select g.id, g.name, group_concat(i.video_id) videos from insight_groups g left join insight_group_items i on i.group_id = g.id where g.channel_id = ? group by g.id order by g.created_at desc", [channelId]),
    studioPlaylists(ownerId),
  ]);
  return {
    videos: videos.rows.map((v) => ({ id: v.id as string, title: v.title as string, thumbnail: thumbnailUrl(v.id as string, v.updated_at, "mqdefault"), short: Boolean(v.is_short) })),
    groups: groups.rows.map((g) => ({ id: g.id as string, name: g.name as string, videos: g.videos ? (g.videos as string).split(",") : [] })),
    playlists: playlists.map((p) => ({ id: p.id, title: p.title, thumbnail: p.image ?? p.thumbnail, count: p.count })),
  };
}

export async function askedReport(channelId: string, ownerId: string, params: Record<string, string | string[] | undefined>) {
  const [q, content] = [parseReport(params), await insightEntities(channelId, ownerId)];
  const known = (entity: string) => {
    const [kind, id] = entity.split(":");
    return kind === "channel" || { video: content.videos, group: content.groups, playlist: content.playlists }[kind]!.some((x) => x.id === id);
  };
  return { q: { ...q, entity: known(q.entity) ? q.entity : "channel", vs: q.vs === "previous" || (q.vs && known(q.vs)) ? q.vs : null }, ...content };
}

export async function savedReports(channelId: string) {
  const { rows } = await run("select id, name, query from insight_reports where channel_id = ? order by created_at desc", [channelId]);
  return rows.map((r) => ({ id: r.id as string, name: r.name as string, query: r.query as string }));
}

async function context(channelId: string, q: ReportQuery, now: number): Promise<Context> {
  const [scope, ids] = scopeOf({ entity: q.entity, channelId });
  const [kind, id] = q.entity.split(":");
  const [also, more] =
    kind === "channel"
      ? [" union all select min(created_at) from purchases where channel_id = ? union all select min(created_at) from posts where channel_id = ?", [channelId, channelId]]
      : kind === "playlist"
        ? [" union all select min(created_at) from video_views where list_id = ?", [id]]
        : ["", []];
  const [{ rows }, partner, money, open] = await Promise.all([
    q.period !== "lifetime"
      ? { rows: [] }
      : run(`select min(at) at from (select min(vv.created_at) at from video_views vv join videos v on v.id = vv.video_id where ${scope}${also})`, [...ids, ...more]),
    isPartner(channelId),
    access("revenue"),
    membershipsOpen(channelId),
  ]);
  const earns = partner && money !== null;
  return { ...rangeOf(q.period, now, Number(rows[0]?.at ?? now)), channelId, entity: q.entity, partner: earns, members: earns && open, filters: q.filters };
}

export async function getReport(channelId: string, q: ReportQuery, now: number): Promise<Report> {
  const c = await context(channelId, q, now);
  const earlier = q.vs === "previous" ? previous(q.period, c) : null;
  const other: Context | null = earlier ? { ...c, ...earlier } : q.vs && q.vs !== "previous" ? { ...c, entity: q.vs } : null;
  const by = q.by === "date" ? null : q.by;
  const list = buckets(c, q.grain);
  const beforeList = other ? buckets(other, q.grain) : [];
  const columns = [...new Set([...q.columns, ...(isMetric(q.sort) ? [q.sort] : [])])];
  const metric = [q.metric, ...q.columns].find((m) => works(m, q.by, c)) ?? "views";
  const none: Cells = new Map();
  const [table, totals, totalLine, rowLines, before, beforeTotals, beforeLine] = await Promise.all([
    measure(c, by, by ? null : q.grain, columns),
    measure(c, null, null, columns),
    measure(c, null, q.grain, [metric]),
    by && !other ? measure(c, by, q.grain, [metric]) : none,
    other ? measure(other, by, by ? null : q.grain, columns) : none,
    other ? measure(other, null, null, columns) : none,
    other ? measure(other, null, q.grain, [metric]) : none,
  ]);
  const ok = (x: Context) => (m: Metric) => works(m, q.by, x);
  const cell = (cells: Cells, key: string, position?: string) => (by ? cells.get(key)?.get("") : cells.get("")?.get(position ?? key));
  const keys = by ? [...new Set([...table.keys(), ...before.keys()])].filter((k) => by !== "age" || k) : list;
  const names = await describe(q.by, keys, q.grain, channelId);
  const rows = keys
    .filter((key) => names.has(key))
    .map((key, i): ReportRow => ({
      key,
      ...names.get(key)!,
      values: fill(cell(table, key), columns, ok(c)),
      ...(other && { before: fill(cell(before, key, beforeList[i]), columns, ok(other)) }),
      series: by && !other ? line(rowLines.get(key), list, metric) : [],
    }));
  const { sort } = q;
  const rank = (r: ReportRow) => Number((isMetric(sort) ? r.values[sort] : sort === "name" ? 0 : r[sort]) ?? -1);
  if (by || sort !== "name") rows.sort((a, b) => rank(b) - rank(a) || a.label.localeCompare(b.label));
  if (q.up) rows.reverse();
  const whole = (x: Context) => (m: Metric) => works(m, null, x);
  return {
    metric,
    text: rangeText(c),
    beforeText: other && rangeText(other),
    buckets: list,
    beforeBuckets: beforeList,
    total: {
      values: fill(totals.get("")?.get(""), columns, whole(c)),
      before: other && fill(beforeTotals.get("")?.get(""), columns, whole(other)),
      series: line(totalLine.get(""), list, metric),
      beforeSeries: line(beforeLine.get(""), beforeList, metric),
    },
    rows: rows.slice(0, 500).map((r, i) => (i < 50 ? r : { ...r, series: [] })),
    available: Object.fromEntries(METRIC_KEYS.map((m) => [m, works(m, q.by, c)])) as Record<Metric, boolean>,
    partner: c.partner,
  };
}

type Shared = Exclude<Dimension, "date" | "content" | "playlist" | "detail" | MoneyDimension>;

export async function breakdowns<D extends Shared>(channelId: string, q: Partial<ReportQuery>, now: number, dimensions: D[]) {
  const c = await context(channelId, { ...parseReport({}), ...q }, now);
  const lists = await Promise.all(
    dimensions.map(async (d) => {
      const rows = [...(await measure(c, d, null, ["views", "hours"]))].filter(([key]) => key || d !== "age").map(([key, cells]) => ({ key, label: labelFor(d, key), views: Number(cells.get("")?.views), hours: Number(cells.get("")?.hours) }));
      const [views, hours] = [rows.reduce((sum, r) => sum + r.views, 0), rows.reduce((sum, r) => sum + r.hours, 0)];
      return [d, rows.map((r) => ({ ...r, share: r.views / views, time: hours ? r.hours / hours : 0 })).sort((a, b) => b.views - a.views)] as const;
    }),
  );
  return Object.fromEntries(lists) as Record<D, (typeof lists)[number][1]>;
}

export async function sourceDetails(channelId: string, q: { entity: string; period: string }, now: number) {
  const c = await context(channelId, parseReport(q), now);
  const [scope, ids] = scopeOf(c);
  const { rows } = await run(
    `select ${KEYS.source} source, ${KEYS.detail} detail, count(*) n from video_views vv join videos v on v.id = vv.video_id where ${scope} and vv.created_at >= ? and vv.created_at < ? group by 1, 2 order by n desc`,
    [...ids, c.from, c.to],
  );
  const sum = (list: typeof rows) => list.reduce((n, r) => n + Number(r.n), 0);
  const found = Object.keys(DETAILED).map((source) => {
    const list = rows.filter((r) => r.source === source);
    return { source, total: sum(list), top: list.filter((r) => r.detail).slice(0, 5) };
  });
  const names = await describe("detail", found.flatMap((f) => f.top.map((r) => r.detail as string)), "day", channelId);
  return Object.fromEntries(
    found.map(({ source, total, top }) => [source, { part: total / Math.max(1, sum(rows)), rows: top.map((r) => ({ label: names.get(r.detail as string)!.label, share: Number(r.n) / total })) }]),
  );
}

export async function insightPeriod(channelId: string, q: { entity?: string; period: string }, now: number): Promise<Period> {
  const { from, to } = await context(channelId, parseReport(q), now);
  return { period: q.period, from, to, days: daysBetween(from, to), text: rangeText({ from, to }) };
}

export const recentMonths = (now: number) => {
  const d = new Date(now);
  return [iso(d), ...[1, 2].map((n) => iso(new Date(d.getFullYear(), d.getMonth() - n, 1)))];
};

export async function published(channelId: string, from: number, to: number) {
  const { rows } = await run("select id, title, updated_at, is_short, published_at from videos where channel_id = ? and visibility = 'public' and published_at >= ? and published_at < ? order by published_at desc", [channelId, from, to]);
  return rows.map((v) => ({ id: v.id as string, title: v.title as string, thumbnail: thumbnailUrl(v.id as string, v.updated_at, "mqdefault"), short: Boolean(v.is_short), day: iso(new Date(Number(v.published_at))) }));
}

const SUMS: Metric[] = ["views", "engaged", "hours", "impressions", "subscribers", ...MONEY_METRICS.filter((m) => ADDITIVE.includes(m))];

async function usualRanges(c: Context, metrics: Metric[]): Promise<Partial<Record<Metric, Usual>>> {
  if (c.entity !== "channel" || Object.keys(c.filters).length) return {};
  const days = daysBetween(c.from, c.to);
  const { rows } = await run("select min(vv.created_at) at from video_views vv join videos v on v.id = vv.video_id where v.channel_id = ?", [c.channelId]);
  const earlier = { ...c, from: Math.max(shift(c.from, -180), shift(Number(rows[0].at ?? c.from), 1)), to: c.from };
  const list = buckets(earlier, "day");
  const windows = list.length - days + 1;
  if (windows < 5) return {};
  const wanted = metrics.filter((m) => SUMS.includes(m));
  const cells = (await measure(earlier, null, "day", wanted)).get("");
  return Object.fromEntries(
    wanted.map((m) => {
      const daily = line(cells, list, m).map(Number);
      const sums = Array.from({ length: windows }, (_, i) => daily.slice(i, i + days).reduce((a, b) => a + b, 0)).sort((a, b) => a - b);
      return [m, { low: sums[Math.floor((windows - 1) / 4)], high: sums[Math.ceil(((windows - 1) * 3) / 4)] }];
    }),
  );
}

const UNITS: Partial<Record<Metric, Unit>> = Object.fromEntries(([[HOURS, "hours"], [TIMES, "time"], [PERCENTS, "%"], [CENTS, "$"]] as const).flatMap(([list, unit]) => list.map((m) => [m, unit])));

export async function trend(channelId: string, q: Partial<ReportQuery>, metrics: Metric[], now: number) {
  const query = { ...parseReport({ by: "date" }), ...q, columns: metrics, vs: "previous" };
  const c = await context(channelId, query, now);
  const [report, usual] = await Promise.all([getReport(channelId, query, now), usualRanges(c, metrics)]);
  const { values, before } = report.total;
  return {
    values,
    usual,
    days: report.buckets,
    labels: report.buckets.map((b) => bucketLabel(b, "day")),
    tips: report.buckets.map((b) => bucketLabel(b, "day", true)),
    metrics: metrics.map((m) => ({
      key: m,
      label: m === "views" && c.entity.startsWith("playlist:") ? "Total views" : METRICS[m].label,
      total: `${m === "subscribers" && Number(values[m]) >= 0 ? "+" : ""}${shortMetric(m, values[m])}`,
      ...(values[m] != null && compare(m, values[m], usual[m], before?.[m], daysBetween(c.from, c.to))),
      values: report.rows.map((r) => (CENTS.includes(m) ? Number(r.values[m]) / 100 : (r.values[m] ?? null))),
      unit: UNITS[m],
    })),
  };
}

const GROUPS = { all: "Monthly audience", fresh: "New viewers", casual: "Casual viewers", regular: "Regular viewers" };

// Always the 28 days up to each day, whatever the period.
export async function audienceTrend(channelId: string, q: { entity?: string; period: string }, now: number) {
  const c = await context(channelId, parseReport(q), now);
  const [before, ...days] = await viewerGroups(c, c.from, c.to);
  const count = (key: keyof typeof GROUPS, g: Groups) => (key === "all" ? g.fresh + g.casual + g.regular : g[key]);
  return (Object.keys(GROUPS) as (keyof typeof GROUPS)[]).map((key) => {
    const values = days.map((g) => count(key, g));
    const total = values.at(-1)!;
    return { key, label: GROUPS[key], count: total, total: shortMetric("viewers", total), values, ...compare("viewers", total, null, q.period === "lifetime" ? null : count(key, before), daysBetween(c.from, c.to)) };
  });
}

const percent = (n: number, all: number) => `${((n / Math.max(1, all)) * 100).toFixed(1)}%`;

async function demographics(c: Context): Promise<SpecialReport> {
  const [scope, ids] = scopeOf(c);
  const { rows } = await run(
    `select vv.age, coalesce(vv.gender, 'unknown') gender, count(*) n, sum(vv.watch_seconds) seconds from video_views vv join videos v on v.id = vv.video_id
     where ${scope} and vv.age is not null and vv.created_at >= ? and vv.created_at < ? group by 1, 2`,
    [...ids, c.from, c.to],
  );
  const ages = ["under 18", "18-24", "25-34", "35-44", "45-54", "55-64", "65+"];
  const all = rows.reduce((sum, r) => sum + Number(r.n), 0);
  const seconds = rows.reduce((sum, r) => sum + Number(r.seconds), 0);
  const of = (age: string, gender: string) => rows.find((r) => r.age === age && r.gender === gender);
  const genders = ["female", "male", "unknown"];
  return {
    name: "Viewer age",
    unit: "percent",
    labels: ages.map((a) => labelFor("age", a)),
    series: all ? genders.map((g) => ({ key: g, label: GENDERS[g], values: ages.map((a) => (Number(of(a, g)?.n ?? 0) / all) * 100) })) : [],
    columns: ["Female", "Male", "User-specified", "Views (%)", "Watch time (hours) (%)"],
    rows: all
      ? ages.map((a) => ({
          key: a,
          label: labelFor("age", a),
          cells: [
            ...genders.map((g) => percent(Number(of(a, g)?.n ?? 0), all)),
            percent(genders.reduce((sum, g) => sum + Number(of(a, g)?.n ?? 0), 0), all),
            percent(genders.reduce((sum, g) => sum + Number(of(a, g)?.seconds ?? 0), 0), seconds),
          ],
        }))
      : [],
  };
}

async function topVideos(c: Context, order: string, extra = "") {
  const [scope, ids] = scopeOf(c);
  const { rows } = await run(
    `select v.id, v.title, v.updated_at, v.is_short, v.duration, v.published_at, count(*) n, sum(vv.watch_seconds) seconds from video_views vv join videos v on v.id = vv.video_id
     where ${scope} and vv.created_at >= ? and vv.created_at < ?${extra} group by v.id order by ${order} limit 25`,
    [...ids, c.from, c.to],
  );
  return rows.map((v) => ({
    key: v.id as string,
    label: v.title as string,
    thumbnail: thumbnailUrl(v.id as string, v.updated_at, "mqdefault"),
    short: Boolean(v.is_short),
    views: Number(v.n),
    average: Number(v.seconds) / Number(v.n),
    duration: Number(v.duration),
    published: Number(v.published_at),
  }));
}

const strip = ({ key, label, duration, thumbnail, short }: Awaited<ReturnType<typeof topVideos>>[number], cells: string[]) => ({ key, label, duration, thumbnail, short, cells });

async function retention(c: Context): Promise<SpecialReport> {
  const videos = await topVideos(c, "n desc");
  const found = await curves(`v.id in (${placeholders(videos.length)})`, videos.map((v) => v.key), videos.length);
  return {
    name: "Content",
    unit: "percent",
    labels: Array.from({ length: 100 }, (_, i) => `${i}% of the video`),
    series: videos.flatMap((v) => found.filter((f) => f.id === v.key).map((f) => ({ key: v.key, label: v.label, values: f.curve.map((n) => n * 100) }))),
    columns: ["Average view duration", "Average percentage viewed", "Views"],
    rows: videos.map((v) => strip(v, [formatMetric("average", v.average), partOf(v), v.views.toLocaleString("en-US")])),
  };
}

async function hourly(ids: string[], start: string, hours: number) {
  const { rows } = await run(
    `select v.id, cast((vv.created_at - ${start}) / ${HOUR} as integer) h, count(*) n from video_views vv join videos v on v.id = vv.video_id
     where v.id in (${placeholders(ids.length)}) and vv.created_at >= ${start} and vv.created_at < ${start} + ${hours * HOUR} group by 1, 2`,
    ids,
  );
  return (id: string) => {
    const out = Array<number>(hours).fill(0);
    for (const r of rows) if (r.id === id) out[Number(r.h)] = Number(r.n);
    return out;
  };
}

async function first24(c: Context): Promise<SpecialReport> {
  const videos = await topVideos({ ...c, from: 0 }, "v.published_at desc", ` and vv.created_at >= v.published_at and vv.created_at < v.published_at + ${DAY}`);
  const hours = videos.length ? await hourly(videos.map((v) => v.key), "v.published_at", 24) : null;
  const upTo = (id: string) => {
    let sum = 0;
    return hours!(id).map((n) => (sum += n));
  };
  return {
    name: "Content",
    unit: "count",
    labels: Array.from({ length: 24 }, (_, i) => `${i + 1} hour${i ? "s" : ""}`),
    series: videos.map((v) => ({ key: v.key, label: v.label, values: upTo(v.key) })),
    columns: ["Views in the first 24 hours", "Average view duration"],
    rows: videos.map((v) => strip(v, [v.views.toLocaleString("en-US"), formatMetric("average", v.average)])),
  };
}

async function realtime(c: Context, now: number): Promise<SpecialReport> {
  const start = Math.floor(now / HOUR) * HOUR - 47 * HOUR;
  const live = { ...c, from: start, to: now };
  const [videos, minutes] = await Promise.all([topVideos(live, "n desc"), topVideos({ ...live, from: now - HOUR }, "n desc")]);
  const hours = videos.length ? await hourly(videos.map((v) => v.key), String(start), 48) : null;
  return {
    name: "Content",
    unit: "count",
    labels: Array.from({ length: 48 }, (_, i) => new Date(start + i * HOUR).toLocaleString("en-US", { weekday: "short", hour: "numeric" })),
    series: videos.map((v) => ({ key: v.key, label: v.label, values: hours!(v.key) })),
    columns: ["Views • Last 48 hours", "Views • Last 60 minutes"],
    rows: videos.map((v) => strip(v, [v.views.toLocaleString("en-US"), (minutes.find((m) => m.key === v.key)?.views ?? 0).toLocaleString("en-US")])),
  };
}

export async function specialReport(channelId: string, q: ReportQuery, kind: Special, now: number): Promise<SpecialReport & { text: string }> {
  const c = await context(channelId, { ...q, filters: {} }, now);
  const one = kind === "retention" && q.entity.startsWith("video:");
  const report = kind === "demographics" ? await demographics(c) : one ? await videoRetention((await topVideos({ ...c, from: 0 }, "n desc"))[0], channelId, q) : kind === "retention" ? await retention(c) : kind === "first24" ? await first24(c) : await realtime(c, now);
  return { ...report, text: kind === "realtime" ? "Last 48 hours" : kind === "first24" || one ? "Since published" : rangeText(c) };
}

export async function filterOptions(channelId: string) {
  const fixed: Partial<Record<FilterKey, string[]>> = {
    subscription: ["1", "0"],
    loyalty: Object.keys(VIEWERS.loyalty),
    type: ["video", "short", "live"],
    age: ["under 18", "18-24", "25-34", "35-44", "45-54", "55-64", "65+"],
    gender: ["female", "male", "unknown"],
  };
  const seen = async (f: FilterKey) => {
    const { rows } = await run(`select ${KEYS[f]} k from video_views vv join videos v on v.id = vv.video_id where v.channel_id = ? group by 1 order by count(*) desc`, [channelId]);
    return rows.map((r) => r.k as string).filter(Boolean);
  };
  const lists = await Promise.all(FILTERS.map((f) => fixed[f] ?? seen(f)));
  return Object.fromEntries(FILTERS.map((f, i) => [f, lists[i].map((value) => ({ value, label: labelFor(f, value) }))])) as Record<FilterKey, { value: string; label: string }[]>;
}
