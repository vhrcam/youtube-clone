import Link from "next/link";
import { reportHref } from "@/lib/insightTypes";
import { formatMoney } from "@/lib/supers";
import { thumbnailUrl } from "@/lib/videos";
import { Panel } from "./AnalyticsParts";
import MetricTabs from "./MetricTabs";

type Metric = { total: string; change: number | null; values: number[] };
type Source = { label: string; amount: number };
type Month = { label: string; amount: number; ongoing: boolean };
type Top = { id: string; title: string; version: unknown; isShort: boolean; views: number; revenue: number; rpm: number };

function Bars({ rows }: { rows: { label: React.ReactNode; amount: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.amount));
  return (
    <ul className="px-6 pb-5">
      {rows.map((r, i) => (
        <li key={i} className="border-t border-studio-border py-3 first:border-0">
          <div className="flex justify-between text-[13px]">
            <span>{r.label}</span>
            <span>{formatMoney(r.amount)}</span>
          </div>
          <div className="mt-2 h-1 rounded-full bg-black/10 dark:bg-white/15">
            <div className="h-1 rounded-full bg-[#2ba640]" style={{ width: `${(r.amount / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function RevenueReport({ days, labels, revenue, rpm, cpm, months, sources, top }: { days: number; labels: string[]; revenue: Metric; rpm: Metric; cpm: Metric; months: Month[]; sources: Source[]; top: Top[] }) {
  return (
    <>
      <h2 className="mt-8 text-center text-[28px] leading-9">Your channel earned {revenue.total} in the last {days} days</h2>
      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Panel>
            <MetricTabs
              days={days}
              labels={labels}
              metrics={[
                { key: "revenue", label: "Your estimated revenue", unit: "$", ...revenue },
                { key: "rpm", label: "RPM", unit: "$", ...rpm },
                { key: "cpm", label: "CPM", unit: "$", ...cpm },
              ]}
            />
          </Panel>
          <Panel title="Top-earning content" more={top.length ? reportHref({ period: String(days), metric: "revenue", sort: "revenue", columns: ["views", "revenue"] }) : undefined}>
            <div className="overflow-x-auto px-6 pb-5">
              {top.length ? (
                <table className="w-full min-w-[520px] text-[13px]">
                  <thead>
                    <tr className="text-left text-xs text-muted">
                      <th className="py-2 font-normal">Content</th>
                      <th className="w-24 py-2 text-right font-normal">Views</th>
                      <th className="w-20 py-2 text-right font-normal">RPM</th>
                      <th className="w-28 py-2 text-right font-normal">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {top.map((r, i) => (
                      <tr key={r.id} className="border-t border-studio-border">
                        <td className="py-2">
                          <Link href={`/studio/video/${r.id}/monetization`} className="flex items-center gap-3 hover:underline">
                            <span className="w-4 text-muted">{i + 1}</span>
                            <span className="flex h-9 w-16 shrink-0 justify-center">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={thumbnailUrl(r.id, r.version, "mqdefault")} alt="" className={`h-9 rounded-sm object-cover ${r.isShort ? "w-5" : "w-16"}`} />
                            </span>
                            <span className="line-clamp-1">{r.title}</span>
                          </Link>
                        </td>
                        <td className="py-2 text-right">{r.views.toLocaleString("en-US")}</td>
                        <td className="py-2 text-right">{formatMoney(r.rpm)}</td>
                        <td className="py-2 text-right">{formatMoney(r.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="py-6 text-center text-[13px] text-muted">No revenue in this period</p>
              )}
            </div>
          </Panel>
        </div>
        <div className="space-y-6">
          <Panel title="How much you're earning">
            <p className="px-6 pb-1 text-xs text-muted">Monthly · Estimated</p>
            <Bars
              rows={months.map((m) => ({
                label: (
                  <>
                    {m.label} {m.ongoing && <span className="text-muted">(ongoing)</span>}
                  </>
                ),
                amount: m.amount,
              }))}
            />
          </Panel>
          <Panel title="How you make money">
            <p className="px-6 pb-1 text-xs text-muted">Last {days} days · Estimated</p>
            <Bars rows={sources} />
          </Panel>
        </div>
      </div>
    </>
  );
}
