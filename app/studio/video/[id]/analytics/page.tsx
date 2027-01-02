import type { Metadata } from "next";
import Link from "next/link";
import PageSuspense from "@/components/PageSuspense";
import { AbPanel } from "@/components/studio/AbTesting";
import { Funnel, Headline, Panel, Realtime, Retention, Shares } from "@/components/studio/AnalyticsParts";
import AnalyticsTabs from "@/components/studio/AnalyticsTabs";
import PeriodMenu from "@/components/studio/insights/PeriodMenu";
import MetricTabs from "@/components/studio/MetricTabs";
import NoAccess from "@/components/studio/NoAccess";
import { secondary } from "@/components/studio/styles";
import { abReport } from "@/lib/abStudio";
import { access } from "@/lib/access";
import { audience, elementRates, funnel, realtime, retentionCurve, watchFromSubscribers } from "@/lib/analytics";
import { analyticsVideo } from "@/lib/collabs";
import { breakdowns, insightPeriod, recentMonths, trend } from "@/lib/insights";
import { isPeriod, type Metric, type Period, reportHref } from "@/lib/insightTypes";
import { studioVideo } from "@/lib/studio";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Video insights" };

type Props = PageProps<"/studio/video/[id]/analytics">;
type Tab = { id: string; period: Period; now: number; own: boolean; video: Record<string, unknown> };

const TABS = [
  ["overview", "Overview"],
  ["reach", "Reach"],
  ["engagement", "Engagement"],
  ["audience", "Audience"],
] as const;

const count = (n: number) => n.toLocaleString("en-US");

function Columns({ children, side }: { children: React.ReactNode; side: React.ReactNode }) {
  return (
    <div className="mt-4 grid grid-cols-1 gap-x-10 gap-y-6 xl:grid-cols-[1fr_314px]">
      <div className="min-w-0 space-y-6">{children}</div>
      <div className="space-y-6">{side}</div>
    </div>
  );
}

const more = (id: string, own: boolean, q: Parameters<typeof reportHref>[0] = {}) => (own ? reportHref({ entity: `video:${id}`, by: "source", ...q }) : undefined);
const query = ({ id, period: { period } }: Tab) => ({ entity: `video:${id}`, period });

async function Chart({ tab, metrics }: { tab: Tab; metrics: Metric[] }) {
  const { metrics: list, labels, tips } = await trend(tab.video.channel_id as string, query(tab), metrics, tab.now);
  return (
    <Panel>
      <MetricTabs metrics={list} labels={labels} tips={tips} more={tab.own ? { ...query(tab), by: "source" } : undefined} />
    </Panel>
  );
}

async function Sources(tab: Tab) {
  const { source } = await breakdowns(tab.video.channel_id as string, query(tab), tab.now, ["source"]);
  return <Shares title="How viewers find this video" rows={source} more={more(tab.id, tab.own, { period: tab.period.period })} />;
}

async function Watched({ id, now, own, video }: Tab) {
  const [curve, { values }] = await Promise.all([retentionCurve(id), trend(video.channel_id as string, { entity: `video:${id}`, period: "lifetime" }, ["average"], now)]);
  return <Retention curve={curve} duration={Number(video.duration)} average={values.average ?? 0} more={more(id, own, { special: "retention" })} />;
}

async function Overview(tab: Tab) {
  const { id, now, own, video } = tab;
  const views = Number(video.views);
  return (
    <Columns
      side={
        <>
          <Realtime hours={await realtime({ channelId: video.channel_id as string, entity: `video:${id}` }, now)} more={more(id, own, { special: "realtime" })} />
          <Sources {...tab} />
        </>
      }
    >
      <Headline title={`${own ? "Your" : "This"} video has gotten ${count(views)} view${views === 1 ? "" : "s"} since it was published`} />
      <Chart tab={tab} metrics={["views", "hours", ...(own ? (["subscribers"] as const) : [])]} />
      <Watched {...tab} />
    </Columns>
  );
}

async function Reach(tab: Tab) {
  const { id, own, period, video } = tab;
  const [steps, test] = await Promise.all([funnel({ channelId: video.channel_id as string, entity: `video:${id}` }, period.from, period.to), own ? abReport(id) : null]);
  return (
    <Columns side={<Sources {...tab} />}>
      <Chart tab={tab} metrics={video.is_short ? ["views", "stayed", "viewers"] : ["impressions", "ctr", "views", "viewers"]} />
      {test && <AbPanel videoId={id} test={test} />}
      <Funnel {...steps} />
    </Columns>
  );
}

async function Engagement(tab: Tab) {
  const [likes, dislikes] = [Number(tab.video.likes), Number(tab.video.dislikes)];
  const elements = await elementRates(tab.id, tab.period.from, tab.period.to);
  return (
    <Columns
      side={
        <>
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
          <Shares
            title="End screen element click rate"
            empty={elements.length ? "Nobody has seen your end screen in this period" : "This video doesn't have an end screen"}
            rows={elements.some((e) => e.shown) ? elements : []}
          />
        </>
      }
    >
      <Chart tab={tab} metrics={["hours", "average"]} />
      <Watched {...tab} />
    </Columns>
  );
}

async function Audience(tab: Tab) {
  const scope = { channelId: tab.video.channel_id as string, entity: `video:${tab.id}` };
  const { from, to } = tab.period;
  const [people, subscribed] = await Promise.all([audience(scope, from, to), watchFromSubscribers(scope, from, to)]);
  const part = (n: number) => (people.unique ? n / people.unique : 0);
  return (
    <Columns
      side={
        <Shares
          title="Watch time from subscribers"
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
      <Chart tab={tab} metrics={["viewers", "views"]} />
      <Shares
        title="Returning and new viewers"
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
  const [{ id }, asked, me, now] = await Promise.all([params, searchParams, access("view"), requestTime()]);
  if (!me) return <NoAccess />;
  const own = await studioVideo(id, "view");
  const video = own ?? (me && (await analyticsVideo(id, me.channel.id)));
  if (!video) return <p className="px-8 pt-10 text-base">This video isn&apos;t available.</p>;
  const tab = TABS.find(([key]) => key === asked.tab)?.[0] ?? "overview";
  const period = await insightPeriod(video.channel_id as string, { entity: `video:${id}`, period: typeof asked.period === "string" && isPeriod(asked.period) ? asked.period : "lifetime" }, now);
  const View = VIEWS[tab];
  return (
    <div className="px-8 pt-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-[32px] leading-10 font-bold">Video insights</h1>
        {own && (
          <Link href={more(id, true)!} className={secondary}>
            Advanced mode
          </Link>
        )}
      </div>
      {!own && <p className="mt-2 text-sm text-muted">{video.title as string}</p>}
      <AnalyticsTabs base={`/studio/video/${id}/analytics`} tabs={TABS} active={tab} keep={period.period === "lifetime" ? {} : { period: period.period }}>
        <PeriodMenu now={period} months={recentMonths(now)} standard="lifetime" lifetime="Since published" />
      </AnalyticsTabs>
      <View id={id} period={period} now={now} own={Boolean(own)} video={video} />
    </div>
  );
}

export default function VideoAnalyticsPage(props: Props) {
  return (
    <PageSuspense>
      <VideoAnalytics {...props} />
    </PageSuspense>
  );
}
