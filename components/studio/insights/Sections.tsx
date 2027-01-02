import { bellRates, viewerHours, viewerTastes } from "@/lib/audience";
import { audienceTrend, breakdowns, trend } from "@/lib/insights";
import type { Metric, Period } from "@/lib/insightTypes";
import { Panel } from "../AnalyticsParts";
import AudienceReport from "../AudienceReport";
import MetricTabs from "../MetricTabs";

type Props = { channelId: string; entity?: string; period: Period; now: number };

type AudienceProps = Props & { members?: boolean; own?: boolean };

export async function Audience({ channelId, entity = "channel", period: { period }, now, members = false, own = true }: AudienceProps) {
  const q = { entity, period };
  const scope = { channelId, entity };
  const whole = entity === "channel";
  const extra: Metric[] = [...(own && !entity.startsWith("playlist:") ? (["subscribers"] as const) : []), ...(members ? (["members"] as const) : [])];
  const [groups, { metrics, labels, tips }, hours, parts, bells, tastes] = await Promise.all([
    audienceTrend(channelId, q, now),
    trend(channelId, q, ["viewers", ...extra], now),
    viewerHours(scope, now),
    breakdowns(channelId, q, now, ["age", "gender", "geography", "device", "subscription", "subtitles"]),
    whole ? bellRates(channelId) : undefined,
    whole ? viewerTastes(channelId, now) : undefined,
  ]);
  const columns: Metric[] = ["viewers", "views", ...extra, ...(members ? (["active", "gained", "canceled", "lost"] as const) : [])];
  return (
    <div className="mt-6 space-y-6">
      <Panel>
        <MetricTabs metrics={[...groups, ...metrics.slice(1)]} labels={labels} tips={tips} more={own ? { ...q, by: "date", sort: "name", columns } : undefined} />
      </Panel>
      <AudienceReport q={q} links={own} now={now} hours={hours} parts={parts} bells={bells} tastes={tastes} />
    </div>
  );
}
