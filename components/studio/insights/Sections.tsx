import { audience, viewerHours } from "@/lib/analytics";
import { formatDate } from "@/lib/format";
import { breakdowns, trend } from "@/lib/insights";
import { compare, type Metric, type Period } from "@/lib/insightTypes";
import { dailyRevenue, membershipIncome, monthlyRevenue, revenueOf, topEarning } from "@/lib/revenue";
import { formatMoney } from "@/lib/supers";
import { Panel } from "../AnalyticsParts";
import AudienceReport from "../AudienceReport";
import MetricTabs from "../MetricTabs";
import RevenueReport from "../RevenueReport";

type Props = { channelId: string; entity?: string; period: Period; now: number };

export async function Audience({ channelId, entity = "channel", period: { period, from, to, text }, now, members = false }: Props & { members?: boolean }) {
  const q = { entity, period };
  const scope = { channelId, entity };
  const gained: Metric[] = entity === "channel" ? ["subscribers"] : [];
  const [{ metrics, labels, tips }, stats, hours, parts] = await Promise.all([
    trend(channelId, q, ["viewers", ...(gained.length ? gained : (["views"] as const)), ...(members ? (["members"] as const) : [])], now),
    audience(scope, from, to),
    viewerHours(scope, from, to),
    breakdowns(channelId, q, now, ["age", "gender", "geography", "device", "subscription"]),
  ]);
  return (
    <div className="mt-6 space-y-6">
      <Panel>
        <MetricTabs metrics={metrics} labels={labels} tips={tips} more={{ ...q, by: "date", sort: "name", columns: ["viewers", "views", ...gained, ...(members ? (["members", "active", "gained", "canceled", "lost"] as const) : [])] }} />
      </Panel>
      <AudienceReport q={q} text={text} stats={stats} hours={hours} parts={parts} />
    </div>
  );
}

export async function Revenue({ channelId, entity = "channel", period, now, name = "channel" }: Props & { name?: string }) {
  const { from, to, days } = period;
  const before = from - (to - from);
  const scope = { channelId, entity };
  const whole = entity === "channel";
  const [series, current, previous, previousDays, months, top, memberships] = await Promise.all([
    dailyRevenue(scope, from, to),
    revenueOf(scope, from, to),
    revenueOf(scope, before, from),
    dailyRevenue(scope, before, from),
    monthlyRevenue(scope, now),
    topEarning(scope, from, to),
    whole ? membershipIncome(channelId, from, to) : [],
  ]);
  const rpm = (cents: number, views: number) => (views ? (cents / views) * 1000 : 0);
  const metric = (cents: number, earlier: number, values: number[]) => ({ total: formatMoney(Math.round(cents)), values, ...(period.period !== "lifetime" && compare("revenue", cents, null, earlier, days)) });
  return (
    <RevenueReport
      q={{ entity, period: period.period }}
      name={name}
      text={period.text}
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
        ...(whole ? [{ label: "Memberships", amount: current.membership, ...(memberships.length && { parts: memberships }) }] : []),
        { label: "Supers", amount: current.super_chat + current.super_sticker + current.super_thanks },
      ].sort((a, b) => b.amount - a.amount)}
      top={top}
    />
  );
}
