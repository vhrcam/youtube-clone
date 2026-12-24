import type { Metadata } from "next";
import { Suspense } from "react";
import { Panel, Realtime, Sources, TopContent } from "@/components/studio/AnalyticsParts";
import AnalyticsTabs from "@/components/studio/AnalyticsTabs";
import AudienceReport from "@/components/studio/AudienceReport";
import ContentReport from "@/components/studio/ContentReport";
import MetricTabs from "@/components/studio/MetricTabs";
import NoChannel from "@/components/studio/NoChannel";
import ResearchReport from "@/components/studio/ResearchReport";
import RevenueReport from "@/components/studio/RevenueReport";
import { audience, contentTable, daily, daysAgo, realtime, topContent, totals, trafficSources, viewerHours } from "@/lib/analytics";
import { getChannel } from "@/lib/channels";
import { searchTrends } from "@/lib/research";
import { channelRevenue, dailyRevenue, monthlyRevenue, topEarning } from "@/lib/revenue";
import { viewer } from "@/lib/session";
import { isPartner } from "@/lib/studio";
import { formatMoney } from "@/lib/supers";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Channel analytics" };

const DAY = 86_400_000;
const change = (now: number, before: number) => (before ? (now - before) / before : null);
const shortDate = (ms: number) => new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric" });

async function Overview({ channelId, now }: { channelId: string; now: number }) {
  const scope = { channelId };
  const [series, current, previous, hours, top, sources, channel] = await Promise.all([
    daily(scope, 28, now),
    totals(scope, now - 28 * DAY, now),
    totals(scope, now - 56 * DAY, now - 28 * DAY),
    realtime(scope, now),
    topContent(channelId, now - 28 * DAY),
    trafficSources(scope, now - 28 * DAY),
    getChannel(channelId),
  ]);
  return (
    <>
      <h2 className="mt-8 text-center text-[28px] leading-9">
        Your channel got {current.views.toLocaleString("en-US")} view{current.views === 1 ? "" : "s"} in the last 28 days
      </h2>
      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Panel>
            <MetricTabs
              labels={series.labels.map(shortDate)}
              metrics={[
                { key: "views", label: "Views", total: current.views.toLocaleString("en-US"), change: change(current.views, previous.views), values: series.views },
                { key: "hours", label: "Watch time (hours)", total: current.hours.toFixed(1), change: change(current.hours, previous.hours), values: series.hours },
                { key: "subs", label: "Subscribers", total: `+${current.subs.toLocaleString("en-US")}`, change: change(current.subs, previous.subs), values: series.subs },
              ]}
            />
          </Panel>
          <TopContent rows={top} />
        </div>
        <div className="space-y-6">
          <Realtime subscribers={channel?.subscriberCount ?? 0} hours={hours} />
          <Sources rows={sources} />
        </div>
      </div>
    </>
  );
}

async function Revenue({ channelId, now }: { channelId: string; now: number }) {
  const since = daysAgo(now, 28);
  const before = since - 28 * DAY;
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

async function Research({ channelId, now, q }: { channelId: string; now: number; q: string }) {
  const since = now - 28 * DAY;
  const [viewers, everyone, related] = await Promise.all([
    q ? [] : searchTrends({ since, channelId }),
    q ? [] : searchTrends({ since }),
    q ? searchTrends({ since, q, limit: 25 }) : [],
  ]);
  return <ResearchReport q={q} viewers={viewers} everyone={everyone} related={related} />;
}

async function Analytics({ searchParams }: { searchParams: PageProps<"/studio/analytics">["searchParams"] }) {
  const [me, now, params] = await Promise.all([viewer(), requestTime(), searchParams]);
  if (!me?.channel) return <NoChannel />;
  const partner = await isPartner(me.channel.id);
  const tab = params.tab === "content" || params.tab === "audience" || params.tab === "research" || (partner && params.tab === "revenue") ? params.tab : "overview";
  const from = now - 28 * DAY;
  return (
    <div className="px-8 pt-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-[25px] font-medium">Channel analytics</h1>
        <span className="rounded border border-studio-border px-3 py-1.5 text-[13px]">
          {shortDate(now - 27 * DAY)} – {shortDate(now)} · Last 28 days
        </span>
      </div>
      <AnalyticsTabs
        base="/studio/analytics"
        tabs={[["overview", "Overview"], ["content", "Content"], ["audience", "Audience"], ...(partner ? [["revenue", "Revenue"] as const] : []), ["research", "Research"]]}
        active={tab}
      />
      {tab === "overview" && <Overview channelId={me.channel.id} now={now} />}
      {tab === "revenue" && <Revenue channelId={me.channel.id} now={now} />}
      {tab === "research" && <Research channelId={me.channel.id} now={now} q={typeof params.q === "string" ? params.q.trim().slice(0, 100) : ""} />}
      {tab === "content" && (
        <div className="mt-6">
          <ContentReport rows={await contentTable(me.channel.id, from)} />
        </div>
      )}
      {tab === "audience" && (
        <div className="mt-6">
          <AudienceReport stats={await audience({ channelId: me.channel.id }, from)} hours={await viewerHours(me.channel.id, from)} />
        </div>
      )}
    </div>
  );
}

export default function ChannelAnalytics({ searchParams }: PageProps<"/studio/analytics">) {
  return (
    <Suspense>
      <Analytics searchParams={searchParams} />
    </Suspense>
  );
}
