import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Chips from "@/components/home/Chips";
import { Panel, Realtime, Shares, TopContent } from "@/components/studio/AnalyticsParts";
import AnalyticsTabs from "@/components/studio/AnalyticsTabs";
import AudienceReport from "@/components/studio/AudienceReport";
import ContentReport from "@/components/studio/ContentReport";
import Highlights from "@/components/studio/insights/Highlights";
import MetricTabs from "@/components/studio/MetricTabs";
import NoAccess from "@/components/studio/NoAccess";
import ResearchReport from "@/components/studio/ResearchReport";
import RevenueReport from "@/components/studio/RevenueReport";
import { access } from "@/lib/access";
import { audience, daysAgo, realtime, topContent, totals, viewerHours } from "@/lib/analytics";
import { getChannel } from "@/lib/channels";
import { highlights } from "@/lib/highlights";
import { breakdowns, getReport, trend } from "@/lib/insights";
import { parseReport, reportHref } from "@/lib/insightTypes";
import { researchVideos, searchTrends } from "@/lib/research";
import { parseResearch, type ResearchQuery } from "@/lib/researchTypes";
import { channelRevenue, dailyRevenue, monthlyRevenue, topEarning } from "@/lib/revenue";
import { can } from "@/lib/roles";
import { isPartner } from "@/lib/studio";
import { formatMoney } from "@/lib/supers";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Channel insights" };

type Tab = { channelId: string; days: number; now: number };

const DAY = 86_400_000;
const PERIODS = [7, 28, 90];
const TYPES: Record<string, string> = { Videos: "video", Shorts: "short", Live: "live" };
const change = (now: number, before: number) => (before ? (now - before) / before : null);
const shortDate = (ms: number) => new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric" });

async function Cards({ channelId, days, now }: Tab) {
  return <Highlights shelves={await highlights(channelId, days, now)} />;
}

async function Overview({ channelId, days, now, partner }: Tab & { partner: boolean }) {
  const period = String(days);
  const scope = { channelId };
  const [series, hours, top, channel] = await Promise.all([
    trend(channelId, { period }, ["views", "hours", "subscribers", ...(partner ? (["revenue"] as const) : [])], now),
    realtime(scope, now),
    topContent(channelId, daysAgo(now, days)),
    getChannel(channelId),
  ]);
  const views = Number(series.values.views);
  const moved = Math.round((change(views, Number(series.before?.views)) ?? 0) * 100);
  return (
    <>
      <h2 className="mt-8 text-center text-[28px] leading-9">
        Your channel got {views.toLocaleString("en-US")} view{views === 1 ? "" : "s"} in the last {days} days
      </h2>
      {moved !== 0 && (
        <p className="mt-1 text-center text-[15px] text-muted">
          That&apos;s {Math.abs(moved)}% {moved > 0 ? "more" : "less"} than the {days} days before
        </p>
      )}
      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0">
          <Panel more={reportHref({ period })}>
            <MetricTabs {...series} days={days} />
          </Panel>
        </div>
        <Realtime subscribers={channel?.subscriberCount ?? 0} hours={hours} more={reportHref({ special: "realtime" })} />
      </div>
      <div className="mt-6 space-y-8">
        <TopContent rows={top} more={reportHref({ period })} />
        <Suspense fallback={<div className="h-[640px]" />}>
          <Cards channelId={channelId} days={days} now={now} />
        </Suspense>
      </div>
    </>
  );
}

async function Content({ channelId, days, now, type }: Tab & { type: string }) {
  const q = { period: String(days), filters: TYPES[type] ? { type: TYPES[type] } : {} };
  const [series, { source }, report] = await Promise.all([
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
          <Panel more={reportHref(q)}>
            <MetricTabs {...series} days={days} />
          </Panel>
          <ContentReport title={`Top ${type === "All" ? "content" : type === "Live" ? "live streams" : type === "Shorts" ? type : "videos"}`} rows={report.rows.slice(0, 10)} more={reportHref(q)} />
        </div>
        <Shares title="How viewers found your content" rows={source.slice(0, 6)} more={reportHref({ ...q, by: "source" })} />
      </div>
    </>
  );
}

async function Audience({ channelId, days, now }: Tab) {
  const q = { period: String(days) };
  const from = daysAgo(now, days);
  const [series, stats, hours, parts] = await Promise.all([
    trend(channelId, q, ["viewers", "subscribers"], now),
    audience({ channelId }, from),
    viewerHours(channelId, from),
    breakdowns(channelId, q, now, ["age", "gender", "geography", "device", "subscription"]),
  ]);
  return (
    <div className="mt-6 space-y-6">
      <Panel more={reportHref({ ...q, by: "date", sort: "name", metric: "viewers", columns: ["viewers", "views", "subscribers"] })}>
        <MetricTabs {...series} days={days} />
      </Panel>
      <AudienceReport days={days} stats={stats} hours={hours} parts={parts} />
    </div>
  );
}

async function Revenue({ channelId, days, now }: Tab) {
  const since = daysAgo(now, days);
  const before = since - days * DAY;
  const [series, current, previous, previousViews, months, top] = await Promise.all([
    dailyRevenue(channelId, since, now),
    channelRevenue(channelId, since, now),
    channelRevenue(channelId, before, since),
    totals({ channelId }, before, since),
    monthlyRevenue(channelId, now),
    topEarning(channelId, since, now),
  ]);
  const rpm = (cents: number, views: number) => (views ? (cents / views) * 1000 : 0);
  const money = (cents: number) => formatMoney(Math.round(cents));
  return (
    <RevenueReport
      days={days}
      labels={series.labels.map(shortDate)}
      revenue={{ total: money(current.total), change: change(current.total, previous.total), values: series.total }}
      rpm={{ total: money(rpm(current.total, series.views)), change: change(rpm(current.total, series.views), rpm(previous.total, previousViews.views)), values: series.rpm }}
      cpm={{ total: money(current.cpm), change: change(current.cpm, previous.cpm), values: series.cpm }}
      months={months}
      sources={[
        { label: "Watch Page ads", amount: current.watch_ads },
        { label: "Shorts Feed ads", amount: current.shorts_ads },
        { label: "YouTube Premium", amount: current.premium },
        { label: "Memberships", amount: current.membership },
        { label: "Supers", amount: current.super_chat + current.super_sticker + current.super_thanks },
      ].sort((a, b) => b.amount - a.amount)}
      top={top}
    />
  );
}

async function Research({ channelId, userId, now, query }: { channelId: string; userId: string; now: number; query: ResearchQuery }) {
  const since = now - 28 * DAY;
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
  const days = PERIODS.find((d) => String(d) === params.days) ?? 28;
  const type = Object.keys(TYPES).find((t) => t === params.type) ?? "All";
  const props = { channelId: id, days, now };
  const link = (d: number) => `/studio/analytics?${new URLSearchParams({ ...(tab !== "overview" && { tab }), ...(type !== "All" && { type }), days: String(d) })}`;
  return (
    <div className="px-8 pt-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-[32px] leading-10 font-bold">Channel insights</h1>
        <Link href={reportHref({ period: String(days) })} className="flex h-9 items-center rounded-full border border-studio-border px-4 text-sm font-medium hover:bg-hover">
          Advanced mode
        </Link>
      </div>
      <AnalyticsTabs
        base="/studio/analytics"
        tabs={[["overview", "Overview"], ["content", "Content"], ["audience", "Audience"], ...(partner ? [["revenue", "Revenue"] as const] : []), ["research", "Research"]]}
        active={tab}
        keep={days === 28 ? {} : { days: String(days) }}
      />
      {tab === "research" ? (
        <Research channelId={id} userId={me.ownerId} now={now} query={parseResearch(params)} />
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
            <nav aria-label="Period" className="flex gap-2">
              {PERIODS.map((d) => (
                <Link key={d} href={link(d)} scroll={false} aria-current={d === days || undefined} className={`h-8 rounded-lg px-3 text-sm leading-8 font-medium ${d === days ? "bg-chip-active text-chip-active-text" : "bg-chip hover:bg-chip-hover"}`}>
                  {d} days
                </Link>
              ))}
            </nav>
            <span className="text-[13px] text-muted">
              {shortDate(daysAgo(now, days))} – {shortDate(now)}
            </span>
          </div>
          {tab === "overview" && <Overview {...props} partner={partner} />}
          {tab === "content" && <Content {...props} type={type} />}
          {tab === "audience" && <Audience {...props} />}
          {tab === "revenue" && <Revenue {...props} />}
        </>
      )}
    </div>
  );
}

export default function ChannelInsights({ searchParams }: PageProps<"/studio/analytics">) {
  return (
    <Suspense>
      <Insights searchParams={searchParams} />
    </Suspense>
  );
}
