import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AbPanel } from "@/components/studio/AbTesting";
import { Funnel, Panel, Realtime, Retention, Shares } from "@/components/studio/AnalyticsParts";
import AnalyticsTabs from "@/components/studio/AnalyticsTabs";
import MetricTabs from "@/components/studio/MetricTabs";
import NoAccess from "@/components/studio/NoAccess";
import { abReport } from "@/lib/abStudio";
import { access } from "@/lib/access";
import { audience, daily, daysAgo, reach, realtime, retentionCurve, totals, trafficSources, watchFromSubscribers } from "@/lib/analytics";
import { analyticsVideo } from "@/lib/collabs";
import { formatDuration } from "@/lib/format";
import { reportHref } from "@/lib/insightTypes";
import { studioVideo } from "@/lib/studio";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Video insights" };

type Props = PageProps<"/studio/video/[id]/analytics">;
type Tab = { id: string; now: number; own: boolean; video: Record<string, unknown> };

const TABS = [
  ["overview", "Overview"],
  ["reach", "Reach"],
  ["engagement", "Engagement"],
  ["audience", "Audience"],
] as const;

const shortDate = (ms: number) => new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const count = (n: number) => n.toLocaleString("en-US");

function Columns({ children, side }: { children: React.ReactNode; side: React.ReactNode }) {
  return (
    <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[1fr_340px]">
      <div className="min-w-0 space-y-6">{children}</div>
      <div className="space-y-6">{side}</div>
    </div>
  );
}

const more = (id: string, own: boolean, q: Parameters<typeof reportHref>[0] = {}) => (own ? reportHref({ entity: `video:${id}`, by: "source", ...q }) : undefined);

async function Watched({ id, now, own, video }: Tab) {
  const [curve, lifetime] = await Promise.all([retentionCurve(id), totals({ videoId: id }, 0, now)]);
  return <Retention curve={curve} duration={Number(video.duration)} average={lifetime.views ? (lifetime.hours * 3600) / lifetime.views : 0} more={more(id, own, { special: "retention" })} />;
}

async function Overview(tab: Tab) {
  const { id, now, own, video } = tab;
  const scope = { videoId: id };
  const [series, current, hours, sources] = await Promise.all([daily(scope, 28, now), totals(scope, daysAgo(now, 28), now), realtime(scope, now), trafficSources(scope, daysAgo(now, 28))]);
  return (
    <>
      <h2 className="mt-8 text-center text-[28px] leading-9">
        {own ? "Your" : "This"} video has gotten {count(Number(video.views))} view{Number(video.views) === 1 ? "" : "s"} since it was published
      </h2>
      <Columns
        side={
          <>
            <Realtime subscribers={null} hours={hours} more={more(id, own, { special: "realtime" })} />
            <Shares title="How viewers find this video" rows={sources} more={more(id, own)} />
          </>
        }
      >
        <Panel>
          <MetricTabs
            labels={series.labels.map(shortDate)}
            metrics={[
              { key: "views", label: "Views", total: count(current.views), change: null, values: series.views },
              { key: "hours", label: "Watch time (hours)", total: current.hours.toFixed(1), change: null, values: series.hours },
            ]}
          />
        </Panel>
        <Watched {...tab} />
      </Columns>
    </>
  );
}

async function Reach({ id, now, own }: Tab) {
  const scope = { videoId: id };
  const [series, r, sources, test] = await Promise.all([daily(scope, 28, now), reach(scope, 28, now), trafficSources(scope, daysAgo(now, 28)), own ? abReport(id) : null]);
  return (
    <Columns side={<Shares title="How viewers find this video" rows={sources} more={more(id, own)} />}>
      <Panel>
        <MetricTabs
          labels={series.labels.map(shortDate)}
          metrics={[
            { key: "impressions", label: "Impressions", total: count(r.total.impressions), change: null, values: r.impressions },
            { key: "ctr", label: "Impressions click-through rate", total: r.total.impressions ? `${r.total.ctr.toFixed(1)}%` : "–", change: null, values: r.ctr, unit: "%" },
            { key: "views", label: "Views", total: count(series.views.reduce((a, b) => a + b, 0)), change: null, values: series.views },
            { key: "viewers", label: "Unique viewers", total: count(r.total.viewers), change: null, values: r.viewers },
          ]}
        />
      </Panel>
      {test && <AbPanel videoId={id} test={test} />}
      <Funnel {...r.total} />
    </Columns>
  );
}

async function Engagement(tab: Tab) {
  const { id, now, video } = tab;
  const series = await daily({ videoId: id }, 28, now);
  const hours = series.hours.reduce((a, b) => a + b, 0);
  const views = series.views.reduce((a, b) => a + b, 0);
  const likes = Number(video.likes);
  const dislikes = Number(video.dislikes);
  return (
    <Columns
      side={
        <Shares
          title="Likes (vs. dislikes)"
          empty="No likes or dislikes yet"
          rows={
            likes + dislikes
              ? [
                  { label: `Likes (${count(likes)})`, share: likes / (likes + dislikes) },
                  { label: `Dislikes (${count(dislikes)})`, share: dislikes / (likes + dislikes) },
                ]
              : []
          }
        />
      }
    >
      <Panel>
        <MetricTabs
          labels={series.labels.map(shortDate)}
          metrics={[
            { key: "hours", label: "Watch time (hours)", total: hours.toFixed(1), change: null, values: series.hours },
            {
              key: "average",
              label: "Average view duration",
              total: formatDuration(views ? (hours * 3600) / views : 0),
              change: null,
              values: series.views.map((n, i) => (n ? (series.hours[i] * 3600) / n : 0)),
              unit: "time",
            },
          ]}
        />
      </Panel>
      <Watched {...tab} />
    </Columns>
  );
}

async function Audience({ id, now }: Tab) {
  const scope = { videoId: id };
  const from = daysAgo(now, 28);
  const [series, r, people, subscribed] = await Promise.all([daily(scope, 28, now), reach(scope, 28, now), audience(scope, from), watchFromSubscribers(scope, from)]);
  const part = (n: number) => (people.unique ? n / people.unique : 0);
  return (
    <Columns
      side={
        <Shares
          title="Watch time from subscribers"
          empty="Not enough views to show this report"
          rows={
            subscribed == null
              ? []
              : [
                  { label: "Not subscribed", share: 1 - subscribed },
                  { label: "Subscribed", share: subscribed },
                ]
          }
        />
      }
    >
      <Panel>
        <MetricTabs
          labels={series.labels.map(shortDate)}
          metrics={[
            { key: "viewers", label: "Unique viewers", total: count(people.unique), change: null, values: r.viewers },
            { key: "views", label: "Views", total: count(people.views), change: null, values: series.views },
          ]}
        />
      </Panel>
      <Shares
        title="Returning and new viewers"
        empty="Not enough views to show this report"
        rows={
          people.unique
            ? [
                { label: `New viewers (${count(people.newViewers)})`, share: part(people.newViewers) },
                { label: `Returning viewers (${count(people.returning)})`, share: part(people.returning) },
              ]
            : []
        }
      />
    </Columns>
  );
}

const VIEWS = { overview: Overview, reach: Reach, engagement: Engagement, audience: Audience };

async function VideoAnalytics({ params, searchParams }: Props) {
  const [{ id }, query, me, now] = await Promise.all([params, searchParams, access("view"), requestTime()]);
  if (!me) return <NoAccess />;
  const own = await studioVideo(id, "view");
  const video = own ?? (me && (await analyticsVideo(id, me.channel.id)));
  if (!video) return <p className="px-8 pt-10 text-[15px]">This video isn&apos;t available.</p>;
  const tab = TABS.find(([key]) => key === query.tab)?.[0] ?? "overview";
  const View = VIEWS[tab];
  return (
    <div className="px-8 pt-6 pb-10">
      <p className="text-[13px] text-muted">
        <Link href={own ? "/studio/content" : "/studio/content?tab=collaborations"} className="hover:underline">
          {own ? "Channel content" : "Collaborations"}
        </Link>{" "}
        › Video insights
      </p>
      <div className="mt-1 flex items-center justify-between gap-4">
        <h1 className="line-clamp-1 text-[25px] leading-9 font-medium">{video.title as string}</h1>
        {own && (
          <Link href={more(id, true)!} className="flex h-9 shrink-0 items-center rounded-full border border-studio-border px-4 text-sm font-medium hover:bg-hover">
            Advanced mode
          </Link>
        )}
      </div>
      <AnalyticsTabs base={`/studio/video/${id}/analytics`} tabs={TABS} active={tab} />
      <View id={id} now={now} own={Boolean(own)} video={video} />
    </div>
  );
}

export default function VideoAnalyticsPage(props: Props) {
  return (
    <Suspense>
      <VideoAnalytics {...props} />
    </Suspense>
  );
}
