import Link from "next/link";
import { Icon } from "@/components/icons";
import { type Compared, periodPhrase, reportHref } from "@/lib/insightTypes";
import { formatMoney } from "@/lib/supers";
import { thumbnailUrl } from "@/lib/videos";
import { Headline, Panel } from "./AnalyticsParts";
import MetricTabs from "./MetricTabs";

type Metric = { total: string; values: number[] } & Partial<Compared>;
type Part = { label: string; count: number; amount: number };
type Source = { label: string; amount: number; parts?: Part[] };
type Month = { label: string; amount: number; ongoing: boolean };
type Top = { id: string; title: string; version: unknown; isShort: boolean; views: number; revenue: number; rpm: number };

function Bars({ rows }: { rows: { label: React.ReactNode; amount: number; parts?: Part[] }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.amount));
  return (
    <ul className="px-6 pb-5">
      {rows.map((r, i) => {
        const row = (
          <>
            <span className="flex items-center text-sm">
              <span>{r.label}</span>
              {r.parts && <Icon name="chevronDown" size={18} className="ml-1 group-open:rotate-180" />}
              <span className="ml-auto">{formatMoney(r.amount)}</span>
            </span>
            <span className="mt-2 block h-1 rounded-full bg-black/10 dark:bg-white/15">
              <span className="block h-1 rounded-full bg-[#2ba640]" style={{ width: `${(r.amount / max) * 100}%` }} />
            </span>
          </>
        );
        return (
          <li key={i} className="border-t border-studio-border py-3 first:border-0">
            {r.parts ? (
              <details className="group">
                <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">{row}</summary>
                {r.parts.map((p) => (
                  <p key={p.label} className="mt-2.5 flex justify-between text-xs text-muted">
                    <span>{`${p.label} (${p.count.toLocaleString("en-US")})`}</span>
                    <span>{formatMoney(p.amount)}</span>
                  </p>
                ))}
              </details>
            ) : (
              row
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default function RevenueReport({ q, name, text, labels, revenue, rpm, cpm, sold, months, sources, top }: { q: { entity: string; period: string }; name: string; text: string; labels: string[]; revenue: Metric; rpm: Metric; cpm: Metric; sold: Metric | null; months: Month[]; sources: Source[]; top: Top[] }) {
  return (
    <>
      <Headline title={`Your ${name} earned ${revenue.total} ${periodPhrase(q.period)}`} />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Panel>
            <MetricTabs
              labels={labels}
              more={{ ...q, by: "date", sort: "name", columns: ["revenue", "views"] }}
              metrics={[
                { key: "revenue", label: "Estimated revenue", unit: "$", ...revenue },
                { key: "rpm", label: "RPM", unit: "$", ...rpm },
                { key: "cpm", label: "CPM", unit: "$", ...cpm },
                ...(sold ? [{ key: "sold", label: "Transactions revenue", unit: "$" as const, ...sold }] : []),
              ]}
            />
          </Panel>
          <Panel title="Top-earning content" more={top.length ? reportHref({ ...q, metric: "revenue", sort: "revenue", columns: ["views", "revenue"] }) : undefined}>
            <div className="overflow-x-auto px-6 pb-5">
              {top.length ? (
                <table className="w-full min-w-[520px] text-sm">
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
                              <img src={thumbnailUrl(r.id, r.version, "mqdefault")} alt="" className={`h-9 rounded object-cover ${r.isShort ? "w-5" : "w-16"}`} />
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
                <p className="py-6 text-center text-sm text-muted">No revenue in this period</p>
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
            <p className="px-6 pb-1 text-xs text-muted">{text} · Estimated</p>
            <Bars rows={sources} />
          </Panel>
        </div>
      </div>
    </>
  );
}
