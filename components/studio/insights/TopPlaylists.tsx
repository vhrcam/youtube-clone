import Link from "next/link";
import type { Values } from "@/lib/insights";
import { formatMetric, type Metric } from "@/lib/insightTypes";
import type { StudioPlaylist } from "@/lib/studioPlaylists";
import { Panel } from "../AnalyticsParts";

const COLUMNS: [Metric, string][] = [["listViews", "Views from playlist"], ["listHours", "Watch time (hours)"], ["listAverage", "Average view duration"]];

export default function TopPlaylists({ title, rows, more }: { title: string; rows: (StudioPlaylist & { values: Values })[]; more: string }) {
  return (
    <Panel title={title} more={rows.length ? more : undefined}>
      {rows.length ? (
        <div className="overflow-x-auto px-6 pb-3">
          <table className="w-full min-w-[600px] text-sm">
            <thead>
              <tr className="text-xs text-muted">
                <th className="py-2 text-left font-normal">Playlist</th>
                {COLUMNS.map(([key, label]) => (
                  <th key={key} className="py-2 pl-4 text-right font-normal">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="border-t border-studio-border">
                  <td className="w-1/2 py-2">
                    <Link href={`/studio/playlist/${p.id}/analytics`} className="flex items-center gap-3 hover:underline">
                      <span className="flex h-9 w-16 shrink-0 justify-center overflow-hidden rounded bg-skeleton">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {(p.image ?? p.thumbnail) && <img src={(p.image ?? p.thumbnail)!} alt="" className={`h-full object-cover ${p.image ? "w-9" : "w-full"}`} />}
                      </span>
                      <span className="line-clamp-2">{p.title}</span>
                    </Link>
                  </td>
                  {COLUMNS.map(([key]) => (
                    <td key={key} className="py-2 pl-4 text-right tabular-nums">
                      {formatMetric(key, p.values[key])}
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
