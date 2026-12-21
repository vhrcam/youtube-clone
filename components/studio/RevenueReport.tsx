import Link from "next/link";
import { formatMoney } from "@/lib/supers";
import { thumbnailUrl } from "@/lib/videos";
import { Panel } from "./AnalyticsParts";
import MetricTabs from "./MetricTabs";

type Series = { labels: string[]; total: number[]; memberships: number[]; supers: number[] };
type Source = { label: string; amount: number };
type Top = { id: string; title: string; version: unknown; revenue: number; count: number };

const dollars = (values: number[]) => formatMoney(Math.round(values.reduce((a, b) => a + b, 0) * 100));

export default function RevenueReport({ series, previous, sources, top }: { series: Series; previous: { total: number; memberships: number; supers: number }; sources: Source[]; top: Top[] }) {
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
  const change = (now: number, before: number) => (before ? (now - before) / before : null);
  const all = sources.reduce((a, s) => a + s.amount, 0);
  return (
    <>
      <h2 className="mt-8 text-center text-[28px]">Your channel earned {dollars(series.total)} in the last 28 days</h2>
      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Panel>
            <MetricTabs
              labels={series.labels}
              metrics={[
                { key: "total", label: "Your estimated revenue", total: dollars(series.total), change: change(sum(series.total), previous.total), values: series.total },
                { key: "memberships", label: "Memberships", total: dollars(series.memberships), change: change(sum(series.memberships), previous.memberships), values: series.memberships },
                { key: "supers", label: "Supers", total: dollars(series.supers), change: change(sum(series.supers), previous.supers), values: series.supers },
              ]}
            />
          </Panel>
          <Panel title="Top content by Supers revenue">
            <div className="px-6 pb-5">
              {top.length ? (
                <table className="w-full text-[13px]">
                  <thead>
                    <tr className="text-left text-xs text-muted">
                      <th className="py-2 font-normal">Content</th>
                      <th className="w-24 py-2 text-right font-normal">Supers</th>
                      <th className="w-28 py-2 text-right font-normal">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {top.map((r, i) => (
                      <tr key={r.id} className="border-t border-studio-border">
                        <td className="py-2">
                          <Link href={`/studio/video/${r.id}/analytics`} className="flex items-center gap-3 hover:underline">
                            <span className="w-4 text-muted">{i + 1}</span>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={thumbnailUrl(r.id, r.version, "mqdefault")} alt="" className="h-9 w-16 rounded-sm object-cover" />
                            <span className="line-clamp-1">{r.title}</span>
                          </Link>
                        </td>
                        <td className="py-2 text-right">{r.count}</td>
                        <td className="py-2 text-right">{formatMoney(r.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="py-6 text-center text-[13px] text-muted">No Supers in this period</p>
              )}
            </div>
          </Panel>
        </div>
        <Panel title="How you make money">
          <ul className="px-6 pb-5">
            {sources.map((s) => (
              <li key={s.label} className="border-t border-studio-border py-3 first:border-0">
                <div className="flex justify-between text-[13px]">
                  <span>{s.label}</span>
                  <span>{formatMoney(s.amount)}</span>
                </div>
                <div className="mt-2 h-1 rounded-full bg-black/10 dark:bg-white/15">
                  <div className="h-1 rounded-full bg-[#2ba640]" style={{ width: `${all ? (s.amount / all) * 100 : 0}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
