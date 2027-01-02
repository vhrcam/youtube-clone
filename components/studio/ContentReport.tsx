import Link from "next/link";
import type { ReportRow } from "@/lib/insights";
import { formatMetric, type Metric } from "@/lib/insightTypes";
import { Panel } from "./AnalyticsParts";

const COLUMNS: [Metric, string][] = [["views", "Views"], ["hours", "Watch time (hours)"], ["average", "Average view duration"], ["ctr", "Click-through rate"]];

export default function ContentReport({ title, rows, more, columns = COLUMNS }: { title: string; rows: ReportRow[]; more: string; columns?: [Metric, string][] }) {
  return (
    <Panel title={title} more={rows.length ? more : undefined}>
      {rows.length ? (
        <div className="overflow-x-auto px-6 pb-3">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="text-xs text-muted">
                <th className="py-2 text-left font-normal">Content</th>
                {columns.map(([key, label]) => (
                  <th key={key} className="py-2 pl-4 text-right font-normal">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key} className="border-t border-studio-border">
                  <td className="w-1/2 py-2">
                    <Link href={`/studio/video/${r.key}/analytics`} className="flex items-center gap-3 hover:underline">
                      <span className="flex w-16 shrink-0 justify-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={r.thumbnail} alt="" className={`h-9 rounded object-cover ${r.short ? "w-5" : "w-16"}`} />
                      </span>
                      <span className="line-clamp-2">{r.label}</span>
                    </Link>
                  </td>
                  {columns.map(([key]) => (
                    <td key={key} className="py-2 pl-4 text-right tabular-nums">
                      {formatMetric(key, r.values[key])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="px-6 pt-4 pb-10 text-center text-sm text-muted">No views in this period</p>
      )}
    </Panel>
  );
}
