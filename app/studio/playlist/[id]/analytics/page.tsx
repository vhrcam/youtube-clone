import type { Metadata } from "next";
import Link from "next/link";
import PageSuspense from "@/components/PageSuspense";
import { Headline, Panel, Realtime, Shares, TopContent } from "@/components/studio/AnalyticsParts";
import AnalyticsTabs from "@/components/studio/AnalyticsTabs";
import ContentReport from "@/components/studio/ContentReport";
import PeriodMenu from "@/components/studio/insights/PeriodMenu";
import Revenue from "@/components/studio/insights/Revenue";
import { Audience } from "@/components/studio/insights/Sections";
import MetricTabs from "@/components/studio/MetricTabs";
import NoAccess from "@/components/studio/NoAccess";
import { secondary } from "@/components/studio/styles";
import { access } from "@/lib/access";
import { realtime, topContent } from "@/lib/analytics";
import { breakdowns, getReport, insightPeriod, recentMonths, trend } from "@/lib/insights";
import { isPeriod, type Metric, parseReport, type Period, periodPhrase, reportHref } from "@/lib/insightTypes";
import { isPartner } from "@/lib/partner";
import { can } from "@/lib/roles";
import { studioPlaylist } from "@/lib/studioPlaylists";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Playlist insights" };

type Props = PageProps<"/studio/playlist/[id]/analytics">;
type Tab = { channelId: string; entity: string; period: Period; now: number; name: string; items: string };

const DAY = 86_400_000;
const ITEMS = { podcast: "episodes", course: "lessons", playlist: "videos" };
const COLUMNS: Metric[] = ["views", "listViews", "hours", "average", "ctr"];

async function Overview({ channelId, entity, period: p, now, name, items, partner }: Tab & { partner: boolean }) {
  const { period, from, to } = p;
  const q = { entity, period };
  const scope = { channelId, entity };
  const [{ values, metrics, labels, tips }, hours, latest, top] = await Promise.all([
    trend(channelId, q, ["views", "listViews", "listHours", "listAverage", ...(partner ? (["revenue"] as const) : [])], now),
    realtime(scope, now),
    topContent(scope, now - 2 * DAY, now, 3),
    topContent(scope, from, to),
  ]);
  const views = Number(values.views);
  return (
    <>
      <div className="mt-4 grid grid-cols-1 gap-10 xl:grid-cols-[1fr_314px]">
        <div className="min-w-0">
          <Headline title={`Your ${name} got ${views.toLocaleString("en-US")} view${views === 1 ? "" : "s"} ${periodPhrase(period)}`} />
          <Panel>
            <MetricTabs metrics={metrics} labels={labels} tips={tips} more={{ ...q, columns: ["views", "hours", "listViews", "listHours", "listAverage"] }} />
          </Panel>
        </div>
        <Realtime hours={hours} top={latest} more={reportHref({ entity, special: "realtime" })} />
      </div>
      <div className="mt-6">
        <TopContent title={`Top ${items} in this period`} rows={top} more={reportHref(q)} />
      </div>
    </>
  );
}

async function Content({ channelId, entity, period: { period }, now, items }: Tab) {
  const q = { entity, period };
  const [{ metrics, labels, tips }, { source }, { rows }] = await Promise.all([
    trend(channelId, q, ["views", "impressions", "ctr", "average"], now),
    breakdowns(channelId, q, now, ["source"]),
    getReport(channelId, { ...parseReport({}), ...q, columns: [...COLUMNS, "percentage"] }, now),
  ]);
  return (
    <div className="mt-6 grid grid-cols-1 items-start gap-6 xl:grid-cols-[1fr_340px]">
      <div className="min-w-0 space-y-6">
        <Panel>
          <MetricTabs metrics={metrics} labels={labels} tips={tips} more={q} />
        </Panel>
        <ContentReport
          title={`Top ${items}`}
          rows={rows.slice(0, 10)}
          more={reportHref({ ...q, columns: COLUMNS })}
          columns={[["views", "Total views"], ["listViews", "Views from playlist"], ["hours", "Watch time (hours)"], ["average", "Average view duration"], ["ctr", "Click-through rate"]]}
        />
      </div>
      <div className="space-y-6">
        <Shares title={`How viewers found your ${items}`} rows={source.slice(0, 6)} more={reportHref({ ...q, by: "source" })} />
        <Shares
          title="Average percentage viewed"
          rows={rows.slice(0, 5).map((r) => ({ label: r.label, share: (r.values.percentage ?? 0) / 100 }))}
          more={reportHref({ ...q, special: "retention" })}
        />
      </div>
    </div>
  );
}

async function Insights({ params, searchParams }: Props) {
  const [{ id }, asked, me, now] = await Promise.all([params, searchParams, access("view"), requestTime()]);
  if (!me) return <NoAccess />;
  const playlist = await studioPlaylist(id);
  if (!playlist) return <p className="px-8 pt-10 text-base">This playlist isn&apos;t available.</p>;
  const channelId = me.channel.id;
  const name = playlist.format ?? "playlist";
  const entity = `playlist:${id}`;
  const partner = can(me.role, "revenue") && (await isPartner(channelId));
  const tab = asked.tab === "content" || asked.tab === "audience" || (partner && asked.tab === "revenue") ? asked.tab : "overview";
  const period = await insightPeriod(channelId, { entity, period: typeof asked.period === "string" && isPeriod(asked.period) ? asked.period : "28" }, now);
  const props = { channelId, entity, period, now, name, items: ITEMS[name] };
  const keep: Record<string, string> = period.period === "28" ? {} : { period: period.period };
  return (
    <div className="px-8 pt-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-[32px] leading-10 font-bold first-letter:uppercase">{name} insights</h1>
        <Link href={reportHref({ entity, period: period.period })} className={secondary}>
          Advanced mode
        </Link>
      </div>
      <AnalyticsTabs
        base={`/studio/playlist/${id}/analytics`}
        tabs={[["overview", "Overview"], ["content", "Content"], ["audience", "Audience"], ...(partner ? [["revenue", "Revenue"] as const] : [])]}
        active={tab}
        keep={keep}
      >
        <PeriodMenu now={period} months={recentMonths(now)} standard="28" />
      </AnalyticsTabs>
      {tab === "overview" && <Overview {...props} partner={partner} />}
      {tab === "content" && <Content {...props} />}
      {tab === "audience" && <Audience {...props} />}
      {tab === "revenue" && <Revenue {...props} base={`/studio/playlist/${id}/analytics?${new URLSearchParams({ tab, ...keep })}`} source={asked.source} />}
    </div>
  );
}

export default function PlaylistInsights(props: Props) {
  return (
    <PageSuspense>
      <Insights {...props} />
    </PageSuspense>
  );
}
