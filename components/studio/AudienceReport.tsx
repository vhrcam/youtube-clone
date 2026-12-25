import type { breakdowns } from "@/lib/insights";
import { reportHref } from "@/lib/insightTypes";
import { Panel, Shares } from "./AnalyticsParts";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

type Parts = Awaited<ReturnType<typeof breakdowns<"age" | "gender" | "geography" | "device" | "subscription">>>;

export default function AudienceReport({ days, stats, hours, parts }: { days: number; stats: { unique: number; returning: number; newViewers: number; subscribed: number; views: number }; hours: number[][]; parts: Parts }) {
  const period = String(days);
  const max = Math.max(1, ...hours.flat());
  const share = (n: number) => (stats.unique ? `${((n / stats.unique) * 100).toFixed(1)}%` : "0%");
  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      <Panel title="Returning and new viewers">
        <div className="grid grid-cols-3 gap-4 px-6 pb-5">
          {[
            ["Returning viewers", stats.returning],
            ["New viewers", stats.newViewers],
            ["Unique viewers", stats.unique],
          ].map(([label, n]) => (
            <div key={label}>
              <p className="text-[13px] text-muted">{label}</p>
              <p className="text-[28px] leading-tight">{Number(n).toLocaleString("en-US")}</p>
            </div>
          ))}
          <div className="col-span-3 mt-2 flex h-3 overflow-hidden rounded-full bg-studio-bg">
            <div className="bg-[var(--viz-1)]" style={{ width: share(stats.returning) }} />
            <div className="ml-0.5 bg-[var(--viz-3)]" style={{ width: share(stats.newViewers) }} />
          </div>
          <p className="col-span-3 text-xs text-muted">
            {share(stats.returning)} returning · {share(stats.newViewers)} new · {stats.subscribed.toLocaleString("en-US")} signed-in subscriber{stats.subscribed === 1 ? "" : "s"} watched
          </p>
        </div>
      </Panel>
      <Panel title="When your viewers are on YouTube">
        <div className="px-6 pb-5">
          <p className="mb-3 text-xs text-muted">Your local time · Last {days} days</p>
          <div className="grid grid-cols-[32px_repeat(24,1fr)] gap-0.5 text-[10px] text-muted">
            {hours.map((row, d) => (
              <div key={d} className="contents">
                <span className="leading-4">{DAYS[d]}</span>
                {row.map((n, h) => (
                  <span key={h} title={`${DAYS[d]} ${h}:00 · ${n} views`} className="h-4 rounded-sm bg-[var(--viz-1)]" style={{ opacity: 0.08 + (n / max) * 0.92 }} />
                ))}
              </div>
            ))}
            <span />
            {Array.from({ length: 24 }, (_, h) => (
              <span key={h} className="text-center">
                {h % 6 === 0 ? `${h}h` : ""}
              </span>
            ))}
          </div>
        </div>
      </Panel>
      <Shares title="Age" rows={parts.age.toSorted((a, b) => a.label.localeCompare(b.label))} more={reportHref({ special: "demographics", period })} />
      <Shares title="Top geographies" rows={parts.geography.slice(0, 7)} more={reportHref({ by: "geography", period })} />
      <Shares title="Gender" rows={parts.gender} more={reportHref({ by: "gender", period })} />
      <Shares title="Device type" rows={parts.device} more={reportHref({ by: "device", period })} />
      <Shares title="Watch time from subscribers" rows={parts.subscription.map((r) => ({ label: r.label, share: r.time }))} more={reportHref({ by: "subscription", period, metric: "hours", sort: "hours" })} />
    </div>
  );
}
