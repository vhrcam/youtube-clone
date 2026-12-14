import Link from "next/link";
import { formatDate, formatDuration } from "@/lib/format";
import { Panel } from "./AnalyticsParts";

type Row = { id: string; title: string; thumbnail: string; duration: number; isShort: boolean; publishedAt: number | null; views: number; hours: number; avgDuration: number };

export default function ContentReport({ rows }: { rows: Row[] }) {
  return (
    <Panel title="Content · Last 28 days">
      <div className="overflow-x-auto px-6 pb-5">
        <table className="w-full min-w-[760px] text-[13px]">
          <thead>
            <tr className="text-left text-xs text-muted">
              <th className="py-2 font-normal">Content</th>
              <th className="w-28 py-2 font-normal">Published</th>
              <th className="w-36 py-2 text-right font-normal">Average view duration</th>
              <th className="w-28 py-2 text-right font-normal">Watch time (hours)</th>
              <th className="w-20 py-2 text-right font-normal">Views</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-studio-border">
                <td className="py-2">
                  <Link href={`/studio/video/${r.id}/analytics`} className="flex items-center gap-3 hover:underline">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={r.thumbnail} alt="" className={`h-9 rounded-sm object-cover ${r.isShort ? "w-5" : "w-16"}`} />
                    <span className="line-clamp-1">{r.title}</span>
                  </Link>
                </td>
                <td className="py-2">{r.publishedAt ? formatDate(r.publishedAt) : "–"}</td>
                <td className="py-2 text-right">
                  {formatDuration(r.avgDuration)} ({r.duration ? Math.round((r.avgDuration / r.duration) * 100) : 0}%)
                </td>
                <td className="py-2 text-right">{r.hours.toFixed(1)}</td>
                <td className="py-2 text-right">{r.views.toLocaleString("en-US")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
