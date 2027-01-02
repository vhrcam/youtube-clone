import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Chips from "@/components/home/Chips";
import PageSuspense from "@/components/PageSuspense";
import { Funnel, Headline, Panel, Realtime, Shares, TopContent } from "@/components/studio/AnalyticsParts";
import AnalyticsTabs from "@/components/studio/AnalyticsTabs";
import ContentReport from "@/components/studio/ContentReport";
import { AcrossFormats, ConcurrentViewers, PublishedContent, TopPosts } from "@/components/studio/insights/ContentCards";
import Highlights from "@/components/studio/insights/Highlights";
import { ChannelMoments } from "@/components/studio/insights/KeyMoments";
import PeriodMenu from "@/components/studio/insights/PeriodMenu";
import Revenue from "@/components/studio/insights/Revenue";
import { Audience } from "@/components/studio/insights/Sections";
import Shows, { type Show } from "@/components/studio/insights/Shows";
import TopPlaylists from "@/components/studio/insights/TopPlaylists";
import MetricTabs from "@/components/studio/MetricTabs";
import NoAccess from "@/components/studio/NoAccess";
import ResearchReport from "@/components/studio/ResearchReport";
import { secondary } from "@/components/studio/styles";
import { access } from "@/lib/access";
import { acrossFormats, funnel, liveAudiences, playlistTotals, postImpressions, publishedCounts, realtime, topContent } from "@/lib/analytics";
import { getChannel } from "@/lib/channels";
import { highlights } from "@/lib/highlights";
import { audienceTrend, breakdowns, getReport, insightPeriod, published, recentMonths, trend } from "@/lib/insights";
import { isPeriod, type Metric, parseReport, type Period, periodPhrase, type ReportQuery, reportHref } from "@/lib/insightTypes";
import { membershipsOpen } from "@/lib/memberships";
import { isPartner } from "@/lib/partner";
import { channelPosts, type Post } from "@/lib/posts";
import { researchVideos, searchTrends } from "@/lib/research";
import { parseResearch, type ResearchQuery } from "@/lib/researchTypes";
import { latestMoments } from "@/lib/retention";
import { can } from "@/lib/roles";
import { studioPlaylists } from "@/lib/studioPlaylists";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Channel insights" };

type Tab = { channelId: string; period: Period; now: number };

const HOUR = 3_600_000;
const TYPES: Record<string, string> = { Videos: "video", Shorts: "short", Live: "live" };
const LISTS = ["Playlists", "Podcasts"];
const count = (n: number) => n.toLocaleString("en-US");

function headline(views: number, usual: { low: number; high: number } | undefined, { period, days }: Period, more: boolean) {
  const plain = `Your channel got ${count(views)} view${views === 1 ? "" : "s"} ${periodPhrase(period)}`;
  if (!usual) return { title: plain };
  const [low, high] = [count(usual.low), count(usual.high)];
  const off = Math.round(Math.abs(views / Math.max(1, (usual.low + usual.high) / 2) - 1) * 100);
  const side = !off ? 0 : views > usual.high ? 1 : views < usual.low ? -1 : 0;
  if (!side) return { title: plain, text: `That's about the same as the ${low}–${high} it usually gets in ${days} days` };
  return {
    title: side < 0 ? `Your channel got ${off}% fewer views than usual ${periodPhrase(period)}` : more ? `Your hard work paid off! Publishing more helped your channel get ${off}% more views than usual.` : `Your channel got ${off}% more views than usual ${periodPhrase(period)}`,
    text: `Your channel got ${count(views)} views, ${side > 0 ? "more" : "less"} than the ${low}–${high} it usually gets in ${days} days`,
  };
}

async function Cards({ channelId, period, now }: Tab) {
  return <Highlights shelves={await highlights(channelId, period, now)} />;
}

async function Overview({ channelId, ownerId, period: p, now, partner }: Tab & { ownerId: string; partner: boolean }) {
  const { period, from, to } = p;
  const scope = { channelId };
  const [{ values, usual, days, ...series }, hours, latest, top, channel, videos, earlier, playlists] = await Promise.all([
    trend(channelId, { period }, ["views", "hours", "subscribers", ...(partner ? (["revenue"] as const) : [])], now),
    realtime(scope, now),
    topContent(scope, now - 48 * HOUR, now, 3),
    topContent(scope, from, to),
    getChannel(channelId),
    published(channelId, from, to),
    published(channelId, from - (to - from), from),
    studioPlaylists(ownerId),
  ]);
  const totals = await playlistTotals(channelId, playlists.filter((l) => l.format).map((l) => l.id), from, to);
  const shows = (format: string): Show[] => playlists.filter((l) => l.format === format).map(({ id, title, image, thumbnail }) => ({ id, title, image, thumbnail, ...(totals.get(id) ?? { views: 0, hours: 0 }) }));
  const [podcasts, courses] = [shows("podcast"), shows("course")];
  const marks = days.map((day, at) => ({ at, videos: videos.filter((v) => v.day === day) })).filter((d) => d.videos.length);
  return (
    <>
      <div className="mt-4 grid grid-cols-1 gap-10 xl:grid-cols-[1fr_314px]">
        <div className="min-w-0">
          <Headline {...headline(Number(values.views), usual.views, p, videos.length > earlier.length)} />
          <Panel>
            <MetricTabs {...series} published={marks} more={{ period }} />
          </Panel>
        </div>
        <div className="space-y-6">
          <Realtime subscribers={channel?.subscriberCount ?? 0} hours={hours} top={latest} more={reportHref({ special: "realtime" })} />
          {podcasts.length > 0 && <Shows name="Podcast" more="See Podcast Insights" shows={podcasts} text={p.text} />}
          {courses.length > 0 && <Shows name="Course" more="See Courses Insights" shows={courses} text={p.text} />}
        </div>
      </div>
      <div className="mt-6 space-y-8">
        <TopContent rows={top} more={reportHref({ period })} />
        <Suspense fallback={<div className="h-[640px]" />}>
          <Cards channelId={channelId} period={p} now={now} />
        </Suspense>
      </div>
    </>
  );
}

async function WholeChannel({ channelId, period: { period, from, to }, now }: Tab) {
  const q = { period, by: "type", metric: "subsGained", sort: "subsGained", columns: ["subsGained"] } satisfies Partial<ReportQuery>;
  const [gained, viewers, counts, [everyone, ...groups]] = await Promise.all([
    getReport(channelId, { ...parseReport({}), ...q }, now),
    acrossFormats({ channelId }, from, to),
    publishedCounts(channelId, from, to),
    audienceTrend(channelId, { period }, now),
  ]);
  const all = Number(gained.total.values.subsGained);
  return (
    <>
      <Shares
        title="Monthly audience"
        note={`${count(everyone.count)} viewers in 28 days`}
        rows={everyone.count ? groups.map((g) => ({ label: `${g.label} (${count(g.count)})`, share: g.count / everyone.count })) : []}
        more={`/studio/analytics?tab=audience&period=${period}`}
      />
      <Shares
        title="Subscribers"
        empty="No new subscribers in this period"
        rows={all ? gained.rows.flatMap(({ label, values: { subsGained: n } }) => (n ? [{ label: `${label} (+${count(n)})`, share: n / all }] : [])) : []}
        more={reportHref(q)}
      />
      <AcrossFormats viewers={viewers} />
      <PublishedContent counts={counts} />
    </>
  );
}

async function Content({ channelId, period, now, type }: Tab & { type: string }) {
  const q = { period: period.period, filters: TYPES[type] ? { type: TYPES[type] } : {} };
  const { from, to } = period;
  const shorts = type === "Shorts";
  const { columns, ...base } = parseReport({});
  const key: Metric[] = shorts ? ["views", "likes", "subscribers"] : ["views", "average", "impressions", "ctr"];
  const [{ metrics, labels, tips }, { source }, report, latest, streams, steps] = await Promise.all([
    trend(channelId, q, key, now),
    breakdowns(channelId, q, now, ["source"]),
    getReport(channelId, { ...base, ...q, columns: shorts ? [...columns, "stayed"] : columns, vs: "previous" }, now),
    type === "Videos" && latestMoments(channelId),
    type === "Live" && liveAudiences(channelId, from, to),
    type === "All" && funnel({ channelId }, from, to),
  ]);
  const name = type === "All" ? "content" : type === "Live" ? "live streams" : shorts ? type : "videos";
  const stayed = Number(report.total.values.stayed) / 100;
  return (
    <div className="mt-6 grid grid-cols-1 items-start gap-6 xl:grid-cols-[1fr_340px]">
      <div className="min-w-0 space-y-6">
        <Panel>
          <MetricTabs metrics={metrics} labels={labels} tips={tips} more={q} />
        </Panel>
        {latest && <ChannelMoments videos={latest} />}
        <ContentReport title={`Top ${name}`} rows={report.rows.slice(0, 10)} more={reportHref(q)} />
        {streams && <ConcurrentViewers streams={streams} />}
        {steps && <Funnel {...steps} />}
      </div>
      <div className="space-y-6">
        <Shares title={`How viewers ${type === "All" ? "found" : "find"} your ${name}`} rows={source.slice(0, 6)} more={reportHref({ ...q, by: "source" })} />
        {shorts && (
          <Shares
            title="How viewers engaged"
            rows={report.total.values.stayed == null ? [] : [{ label: "Stayed to watch", share: stayed }, { label: "Swiped away", share: 1 - stayed }]}
            more={reportHref({ ...q, metric: "stayed", sort: "stayed", columns: ["views", "stayed"] })}
          />
        )}
        {type === "All" && <WholeChannel channelId={channelId} period={period} now={now} />}
      </div>
    </div>
  );
}

const liked = ({ likes, poll }: Post) => likes + (poll?.total ?? 0);

async function Posts({ channelId, ownerId, period: { period, from, to }, now }: Tab & { ownerId: string }) {
  const [trends, { items }, shown] = await Promise.all([trend(channelId, { period }, ["postImpressions", "postLikes", "postSubscribers"], now), channelPosts(channelId, ownerId, { limit: 100 }), postImpressions(channelId, from, to)]);
  const top = items.sort((a, b) => liked(b) - liked(a)).slice(0, 5);
  return (
    <div className="mt-6 space-y-6">
      <Panel>
        <MetricTabs {...trends} metrics={trends.metrics.map((m, i) => ({ ...m, label: ["Impressions", "Likes", "Subscribers"][i] }))} more={{ period }} />
      </Panel>
      <TopPosts posts={top.map((p) => ({ ...p, impressions: shown.get(p.id) ?? 0 }))} />
    </div>
  );
}

async function Lists({ channelId, ownerId, period: { period }, now, type }: Tab & { ownerId: string; type: string }) {
  const q = { period, by: "playlist", metric: "listViews", sort: "listViews", columns: ["listViews", "listHours", "listAverage"] } satisfies Partial<ReportQuery>;
  const [report, playlists] = await Promise.all([getReport(channelId, { ...parseReport({}), ...q }, now), studioPlaylists(ownerId)]);
  const rows = report.rows.flatMap(({ key, values }) => playlists.filter((p) => p.id === key && (type === "Playlists" || p.format === "podcast")).map((p) => ({ ...p, values })));
  return <TopPlaylists title={`Top ${type.toLowerCase()}`} rows={rows.slice(0, 5)} more={reportHref(q)} />;
}

async function Research({ channelId, userId, now, query }: { channelId: string; userId: string; now: number; query: ResearchQuery }) {
  const since = now - 28 * 24 * HOUR;
  const { q } = query;
  const [found, viewers, everyone, related] = await Promise.all([
    researchVideos(channelId, userId, query, now),
    q ? [] : searchTrends({ since, channelId }),
    q ? [] : searchTrends({ since }),
    q ? searchTrends({ since, q, limit: 25 }) : [],
  ]);
  return <ResearchReport query={query} {...found} viewers={viewers} everyone={everyone} related={related} now={now} />;
}

async function Insights({ searchParams }: { searchParams: PageProps<"/studio/analytics">["searchParams"] }) {
  const [me, now, params] = await Promise.all([access("view"), requestTime(), searchParams]);
  if (!me) return <NoAccess />;
  const { id } = me.channel;
  const partner = can(me.role, "revenue") && (await isPartner(id));
  const tab = params.tab === "content" || params.tab === "audience" || params.tab === "research" || (partner && params.tab === "revenue") ? params.tab : "overview";
  const chips = ["All", ...Object.keys(TYPES), "Posts", ...LISTS];
  const type = chips.find((t) => t === params.type) ?? "All";
  const period = await insightPeriod(id, { period: typeof params.period === "string" && isPeriod(params.period) ? params.period : "28" }, now);
  const props = { channelId: id, period, now };
  const keep: Record<string, string> = period.period === "28" ? {} : { period: period.period };
  return (
    <div className="px-8 pt-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-[32px] leading-10 font-bold">Channel insights</h1>
        <Link href={reportHref({ period: period.period })} className={secondary}>
          Advanced mode
        </Link>
      </div>
      <AnalyticsTabs
        base="/studio/analytics"
        tabs={[["overview", "Overview"], ["content", "Content"], ["audience", "Audience"], ...(partner ? [["revenue", "Revenue"] as const] : []), ["research", "Research"]]}
        active={tab}
        keep={keep}
      >
        {tab !== "research" && <PeriodMenu now={period} months={recentMonths(now)} standard="28" />}
      </AnalyticsTabs>
      {tab === "overview" && <Overview {...props} ownerId={me.ownerId} partner={partner} />}
      {tab === "content" && (
        <>
          <div className="mt-6">
            <Chips chips={chips} active={type} param="type" />
          </div>
          {LISTS.includes(type) ? (
            <div className="mt-6">
              <Lists {...props} ownerId={me.ownerId} type={type} />
            </div>
          ) : type === "Posts" ? (
            <Posts {...props} ownerId={me.ownerId} />
          ) : (
            <Content {...props} type={type} />
          )}
        </>
      )}
      {tab === "audience" && <Audience {...props} members={partner && (await membershipsOpen(id))} />}
      {tab === "revenue" && <Revenue {...props} base={`/studio/analytics?${new URLSearchParams({ tab, ...keep })}`} source={params.source} />}
      {tab === "research" && <Research channelId={id} userId={me.ownerId} now={now} query={parseResearch(params)} />}
    </div>
  );
}

export default function ChannelInsights({ searchParams }: PageProps<"/studio/analytics">) {
  return (
    <PageSuspense>
      <Insights searchParams={searchParams} />
    </PageSuspense>
  );
}
