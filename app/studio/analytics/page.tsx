import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Chips from "@/components/home/Chips";
import PageSuspense from "@/components/PageSuspense";
import { Headline, Panel, Realtime, Shares, TopContent } from "@/components/studio/AnalyticsParts";
import AnalyticsTabs from "@/components/studio/AnalyticsTabs";
import AudienceReport from "@/components/studio/AudienceReport";
import ContentReport from "@/components/studio/ContentReport";
import Highlights from "@/components/studio/insights/Highlights";
import PeriodMenu from "@/components/studio/insights/PeriodMenu";
import MetricTabs from "@/components/studio/MetricTabs";
import NoAccess from "@/components/studio/NoAccess";
import ResearchReport from "@/components/studio/ResearchReport";
import RevenueReport from "@/components/studio/RevenueReport";
import { secondary } from "@/components/studio/styles";
import { access } from "@/lib/access";
import { audience, realtime, topContent, viewerHours } from "@/lib/analytics";
import { getChannel } from "@/lib/channels";
import { formatDate } from "@/lib/format";
import { highlights } from "@/lib/highlights";
import { breakdowns, getReport, insightPeriod, published, recentMonths, trend } from "@/lib/insights";
import { compare, isPeriod, parseReport, type Period, periodPhrase, reportHref } from "@/lib/insightTypes";
import { membershipsOpen } from "@/lib/memberships";
import { isPartner } from "@/lib/partner";
import { researchVideos, searchTrends } from "@/lib/research";
import { parseResearch, type ResearchQuery } from "@/lib/researchTypes";
import { channelRevenue, dailyRevenue, membershipIncome, monthlyRevenue, topEarning } from "@/lib/revenue";
import { can } from "@/lib/roles";
import { formatMoney } from "@/lib/supers";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Channel insights" };

type Tab = { channelId: string; period: Period; now: number };

const HOUR = 3_600_000;
const TYPES: Record<string, string> = { Videos: "video", Shorts: "short", Live: "live" };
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

async function Overview({ channelId, period: p, now, partner }: Tab & { partner: boolean }) {
  const { period, from, to } = p;
  const scope = { channelId };
  const [{ values, usual, days, ...series }, hours, latest, top, channel, videos, earlier] = await Promise.all([
    trend(channelId, { period }, ["views", "hours", "subscribers", ...(partner ? (["revenue"] as const) : [])], now),
    realtime(scope, now),
    topContent(channelId, now - 48 * HOUR, now, 3),
    topContent(channelId, from, to),
    getChannel(channelId),
    published(channelId, from, to),
    published(channelId, from - (to - from), from),
  ]);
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
        <Realtime subscribers={channel?.subscriberCount ?? 0} hours={hours} top={latest} more={reportHref({ special: "realtime" })} />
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

async function Content({ channelId, period: { period }, now, type }: Tab & { type: string }) {
  const q = { period, filters: TYPES[type] ? { type: TYPES[type] } : {} };
  const [{ metrics, labels, tips }, { source }, report] = await Promise.all([
    trend(channelId, q, ["views", "impressions", "ctr", "average"], now),
    breakdowns(channelId, q, now, ["source"]),
    getReport(channelId, { ...parseReport({}), ...q, vs: "previous" }, now),
  ]);
  return (
    <>
      <div className="mt-6">
        <Chips chips={["All", ...Object.keys(TYPES)]} active={type} param="type" />
      </div>
      <div className="mt-6 grid grid-cols-1 items-start gap-6 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          <Panel>
            <MetricTabs metrics={metrics} labels={labels} tips={tips} more={q} />
          </Panel>
          <ContentReport title={`Top ${type === "All" ? "content" : type === "Live" ? "live streams" : type === "Shorts" ? type : "videos"}`} rows={report.rows.slice(0, 10)} more={reportHref(q)} />
        </div>
        <Shares title="How viewers found your content" rows={source.slice(0, 6)} more={reportHref({ ...q, by: "source" })} />
      </div>
    </>
  );
}

async function Audience({ channelId, period: { period, from, to, text }, now, members }: Tab & { members: boolean }) {
  const q = { period };
  const [{ metrics, labels, tips }, stats, hours, parts] = await Promise.all([
    trend(channelId, q, ["viewers", "subscribers", ...(members ? (["members"] as const) : [])], now),
    audience({ channelId }, from, to),
    viewerHours(channelId, from, to),
    breakdowns(channelId, q, now, ["age", "gender", "geography", "device", "subscription"]),
  ]);
  return (
    <div className="mt-6 space-y-6">
      <Panel>
        <MetricTabs metrics={metrics} labels={labels} tips={tips} more={{ ...q, by: "date", sort: "name", columns: ["viewers", "views", "subscribers", ...(members ? (["members", "active", "gained", "canceled", "lost"] as const) : [])] }} />
      </Panel>
      <AudienceReport period={period} text={text} stats={stats} hours={hours} parts={parts} />
    </div>
  );
}

async function Revenue({ channelId, period, now }: Tab) {
  const { from, to, days } = period;
  const before = from - (to - from);
  const [series, current, previous, previousDays, months, top, memberships] = await Promise.all([
    dailyRevenue(channelId, from, to),
    channelRevenue(channelId, from, to),
    channelRevenue(channelId, before, from),
    dailyRevenue(channelId, before, from),
    monthlyRevenue(channelId, now),
    topEarning(channelId, from, to),
    membershipIncome(channelId, from, to),
  ]);
  const rpm = (cents: number, views: number) => (views ? (cents / views) * 1000 : 0);
  const metric = (cents: number, earlier: number, values: number[]) => ({ total: formatMoney(Math.round(cents)), values, ...(period.period !== "lifetime" && compare("revenue", cents, null, earlier, days)) });
  return (
    <RevenueReport
      now={period}
      labels={series.labels.map(formatDate)}
      revenue={metric(current.total, previous.total, series.total)}
      rpm={metric(rpm(current.total, series.views), rpm(previous.total, previousDays.views), series.rpm)}
      cpm={metric(current.cpm, previous.cpm, series.cpm)}
      sold={current.sold || previous.sold ? metric(current.sold, previous.sold, series.sold) : null}
      months={months}
      sources={[
        { label: "Watch Page ads", amount: current.watch_ads },
        { label: "Shorts Feed ads", amount: current.shorts_ads },
        { label: "YouTube Premium", amount: current.premium },
        { label: "Memberships", amount: current.membership, ...(memberships.length && { parts: memberships }) },
        { label: "Supers", amount: current.super_chat + current.super_sticker + current.super_thanks },
      ].sort((a, b) => b.amount - a.amount)}
      top={top}
    />
  );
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
  const type = Object.keys(TYPES).find((t) => t === params.type) ?? "All";
  const period = await insightPeriod(id, { period: typeof params.period === "string" && isPeriod(params.period) ? params.period : "28" }, now);
  const props = { channelId: id, period, now };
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
        keep={period.period === "28" ? {} : { period: period.period }}
      >
        {tab !== "research" && <PeriodMenu now={period} months={recentMonths(now)} standard="28" />}
      </AnalyticsTabs>
      {tab === "overview" && <Overview {...props} partner={partner} />}
      {tab === "content" && <Content {...props} type={type} />}
      {tab === "audience" && <Audience {...props} members={partner && (await membershipsOpen(id))} />}
      {tab === "revenue" && <Revenue {...props} />}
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
