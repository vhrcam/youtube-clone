import type { Metadata } from "next";
import Link from "next/link";
import PageSuspense from "@/components/PageSuspense";
import { AbPanel } from "@/components/studio/AbTesting";
import { Funnel, Headline, Panel, Realtime, Shares } from "@/components/studio/AnalyticsParts";
import AnalyticsTabs from "@/components/studio/AnalyticsTabs";
import { VideoMoments } from "@/components/studio/insights/KeyMoments";
import PeriodMenu from "@/components/studio/insights/PeriodMenu";
import Revenue from "@/components/studio/insights/Revenue";
import { Audience } from "@/components/studio/insights/Sections";
import MetricTabs from "@/components/studio/MetricTabs";
import NoAccess from "@/components/studio/NoAccess";
import { secondary } from "@/components/studio/styles";
import { abReport } from "@/lib/abStudio";
import { access } from "@/lib/access";
import { bellsSent, elementRates, funnel, realtime } from "@/lib/analytics";
import { analyticsVideo } from "@/lib/collabs";
import { breakdowns, insightPeriod, recentMonths, sourceDetails, trend } from "@/lib/insights";
import { isPeriod, type Metric, type Period, reportHref } from "@/lib/insightTypes";
import { isPartner } from "@/lib/partner";
import { videoMoments } from "@/lib/retention";
import { can } from "@/lib/roles";
import { studioVideo } from "@/lib/studio";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Video insights" };

type Props = PageProps<"/studio/video/[id]/analytics">;
type Tab = { id: string; period: Period; now: number; own: boolean; partner: boolean; source: unknown; video: Record<string, unknown> };

const TABS = [
  ["overview", "Overview"],
  ["reach", "Reach"],
  ["engagement", "Engagement"],
  ["audience", "Audience"],
  ["revenue", "Revenue"],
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
  const channelId = video.channel_id as string;
  const [moments, { values }] = await Promise.all([videoMoments(id, channelId, Boolean(video.is_short)), trend(channelId, { entity: `video:${id}`, period: "lifetime" }, ["average", "percentage"], now)]);
  return <VideoMoments video={moments} average={values.average ?? 0} watched={values.percentage ?? 0} more={more(id, own, { special: "retention" })} />;
}

async function Overview(tab: Tab) {
  const { id, now, own, partner, video } = tab;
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
      <Chart tab={tab} metrics={["views", "hours", ...(own ? (["subscribers"] as const) : []), ...(partner ? (["revenue"] as const) : [])]} />
      <Watched {...tab} />
    </Columns>
  );
}

const FOUND = [
  ["external", "External sites or app"],
  ["suggested", "Content suggesting this video"],
  ["playlist", "Playlists featuring this video"],
  ["search", "YouTube search terms"],
] as const;

function Bells({ eligible, sent, views }: Awaited<ReturnType<typeof bellsSent>>) {
  return (
    <Panel title="Bell notifications sent">
      {eligible ? (
        <dl className="space-y-3 px-6 pb-5 text-sm">
          {[
            ["Bell notifications sent", `${count(sent)} (${Math.round((sent / eligible) * 100)}% of ${count(eligible)} eligible subscribers)`],
            ["Notifications CTR", sent ? `${Math.min(100, (views / sent) * 100).toFixed(1)}%` : "–"],
            ["Views from bell notifications", count(views)],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-muted">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="px-6 pt-4 pb-10 text-center text-sm text-muted">Not enough subscribers get all notifications to show this report</p>
      )}
    </Panel>
  );
}

async function Reach(tab: Tab) {
  const { id, own, period, video, now } = tab;
  const [steps, test, found, bells] = await Promise.all([
    funnel({ channelId: video.channel_id as string, entity: `video:${id}` }, period.from, period.to),
    own ? abReport(id) : null,
    sourceDetails(video.channel_id as string, query(tab), now),
    own ? bellsSent(id) : null,
  ]);
  return (
    <Columns
      side={
        <>
          <Sources {...tab} />
          {bells && <Bells {...bells} />}
        </>
      }
    >
      <Chart tab={tab} metrics={video.is_short ? ["views", "stayed", "viewers"] : ["impressions", "ctr", "views", "viewers"]} />
      {test && <AbPanel videoId={id} test={test} />}
      <Funnel {...steps} />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {FOUND.map(([source, title]) => (
          <Shares
            key={source}
            title={title}
            note={`Proportion of your total traffic: ${(found[source].part * 100).toFixed(1)}%`}
            rows={found[source].rows}
            more={more(id, own, { period: period.period, filters: { source }, by: "detail" })}
          />
        ))}
      </div>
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
      <Chart tab={tab} metrics={["hours", "average", "engaged"]} />
      <Watched {...tab} />
    </Columns>
  );
}

const Viewers = ({ id, period, now, own, video }: Tab) => <Audience channelId={video.channel_id as string} entity={`video:${id}`} period={period} now={now} own={own} />;

const back = (id: string, tab: string, { period }: Period) => `/studio/video/${id}/analytics?${new URLSearchParams({ tab, ...(period !== "lifetime" && { period }) })}`;

const Earned = ({ id, period, now, source, video }: Tab) => (
  <Revenue channelId={video.channel_id as string} entity={`video:${id}`} period={period} now={now} name={video.is_short ? "Short" : "video"} base={back(id, "revenue", period)} source={source} short={Boolean(video.is_short)} />
);

const VIEWS = { overview: Overview, reach: Reach, engagement: Engagement, audience: Viewers, revenue: Earned };

async function VideoAnalytics({ params, searchParams }: Props) {
  const [{ id }, asked, me, now] = await Promise.all([params, searchParams, access("view"), requestTime()]);
  if (!me) return <NoAccess />;
  const own = await studioVideo(id, "view");
  const video = own ?? (me && (await analyticsVideo(id, me.channel.id)));
  if (!video) return <p className="px-8 pt-10 text-base">This video isn&apos;t available.</p>;
  const partner = Boolean(own) && can(me.role, "revenue") && (await isPartner(me.channel.id));
  const tabs = TABS.filter(([key]) => key !== "revenue" || partner);
  const tab = tabs.find(([key]) => key === asked.tab)?.[0] ?? "overview";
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
      <AnalyticsTabs base={`/studio/video/${id}/analytics`} tabs={tabs} active={tab} keep={period.period === "lifetime" ? {} : { period: period.period }}>
        <PeriodMenu now={period} months={recentMonths(now)} standard="lifetime" lifetime="Since published" />
      </AnalyticsTabs>
      <View id={id} period={period} now={now} own={Boolean(own)} partner={partner} source={asked.source} video={video} />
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
