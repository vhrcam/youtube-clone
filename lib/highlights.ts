import "server-only";
import { viewerGroups } from "./audience";
import { breakdowns, getReport, type ReportRow } from "./insights";
import { formatMetric, parseReport, type Period, reportHref } from "./insightTypes";
import { outliers } from "./research";

type Bars = { label: string; share: number }[];
export type Highlight = { title: string; text: string; href: string; video?: { title: string; thumbnail: string; short: boolean }; bars?: Bars };
export type Shelf = { title: string; cards: Highlight[] };

const percent = (n: number) => `${n > 0 && n < 0.01 ? "<1" : Math.round(n * 100)}%`;
const video = (r: ReportRow) => ({ title: r.label, thumbnail: r.thumbnail!, short: Boolean(r.short) });
const best = <T>(list: T[], score: (item: T) => number) => list.reduce<T | null>((top, item) => (score(item) > (top ? score(top) : 0) ? item : top), null);

export async function highlights(channelId: string, { period, from, to, days }: Period, now: number): Promise<Shelf[]> {
  const [report, parts, groups, scores] = await Promise.all([
    getReport(channelId, { ...parseReport({ period }), columns: ["views", "percentage", "impressions", "ctr"], vs: "previous" }, now),
    breakdowns(channelId, { period }, now, ["type", "source", "geography", "device", "age"]),
    viewerGroups({ channelId }, from, to),
    outliers(channelId),
  ]);
  const { rows, total } = report;
  const views = total.values.views ?? 0;
  if (!views) return [];
  const { type, source, geography, device, age } = parts;
  const top3 = (list: Bars) => list.slice(0, 3);
  const seen = rows.filter((r) => (r.values.views ?? 0) >= 20);

  const content: Highlight[] = [{ title: "Top video", text: `${percent((rows[0].values.views ?? 0) / views)} of your views came from this ${rows[0].short ? "Short" : "video"}`, href: reportHref({ period }), video: video(rows[0]) }];
  const growth = (r: ReportRow) => ((r.before?.views ?? 0) >= 20 ? (r.values.views ?? 0) / r.before!.views! - 1 : 0);
  const rising = best(seen, growth);
  if (rising && growth(rising) >= 0.05) content.push({ title: "On the rise", text: `${percent(growth(rising))} more views than the ${days} days before`, href: reportHref({ entity: `video:${rising.key}`, by: "date", sort: "name", period, vs: "previous" }), video: video(rising) });
  const latest = scores[0];
  if (latest?.score)
    content.push({ title: "Latest upload", text: `${latest.score.toFixed(1)}x the views your ${latest.short ? "Shorts" : "videos"} usually get`, href: `/studio/video/${latest.id}/analytics`, video: latest });
  if (type.length > 1) content.push({ title: "Formats", text: `${type[0].label} bring in ${percent(type[0].share)} of your views`, href: reportHref({ by: "type", period }), bars: type });
  const held = best(seen, (r) => r.values.percentage ?? 0);
  if (held) content.push({ title: "Watched the longest", text: `Viewers watch ${percent((held.values.percentage ?? 0) / 100)} of it on average`, href: reportHref({ period, metric: "percentage", sort: "percentage", columns: ["views", "average", "percentage"] }), video: video(held) });

  const viewers: Highlight[] = [];
  const { fresh, casual, regular } = groups.at(-1)!;
  const everyone = fresh + casual + regular;
  if (everyone)
    viewers.push({
      title: "Coming back",
      text: `${percent(1 - fresh / everyone)} of your monthly audience had watched you before`,
      href: `/studio/analytics?tab=audience&period=${period}`,
      bars: [{ label: "New viewers", share: fresh / everyone }, { label: "Casual viewers", share: casual / everyone }, { label: "Regular viewers", share: regular / everyone }],
    });
  if (geography[0]) viewers.push({ title: "Where they are", text: `${geography[0].label} is your top location, with ${percent(geography[0].share)} of your views`, href: reportHref({ by: "geography", period }), bars: top3(geography) });
  if (age[0]) viewers.push({ title: "Age", text: `People aged ${age[0].label.replace(" years", "")} watch you the most`, href: reportHref({ special: "demographics", period }), bars: top3(age) });
  if (device[0]) viewers.push({ title: "Devices", text: `${percent(device[0].share)} of your views are on a ${device[0].label === "TV" ? "TV" : device[0].label.toLowerCase()}`, href: reportHref({ by: "device", period }), bars: top3(device) });

  const found: Highlight[] = [];
  if (source[0]) found.push({ title: "Biggest source", text: `${percent(source[0].share)} of your views come from ${source[0].label}`, href: reportHref({ by: "source", period }), bars: top3(source) });
  const rate = total.values.ctr;
  if (rate != null) {
    const before = total.before?.ctr;
    const moved = before != null && Math.abs(rate - before) >= 0.05 ? `, ${rate > before ? "up" : "down"} from ${formatMetric("ctr", before)}` : "";
    found.push({ title: "Clicks", text: `${formatMetric("ctr", rate)} of the times your thumbnails were shown, people clicked${moved}`, href: reportHref({ by: "date", sort: "name", period, metric: "ctr", vs: "previous", columns: ["impressions", "ctr"] }) });
    const clicked = best(rows.filter((r) => (r.values.impressions ?? 0) >= 100), (r) => r.values.ctr ?? 0);
    if (clicked) found.push({ title: "Best thumbnail", text: `People clicked it ${formatMetric("ctr", clicked.values.ctr)} of the times they saw it`, href: reportHref({ period, metric: "ctr", sort: "ctr", columns: ["views", "impressions", "ctr"] }), video: video(clicked) });
  }
  const search = source.find((s) => s.key === "search");
  if (search) found.push({ title: "Search", text: `${search.views.toLocaleString("en-US")} view${search.views === 1 ? "" : "s"} came from people searching YouTube`, href: reportHref({ period, filters: { source: "search" } }) });

  return [
    { title: "Your content", cards: content.slice(0, 4) },
    { title: "Your viewers", cards: viewers },
    { title: "How viewers find you", cards: found },
  ].filter((s) => s.cards.length);
}
