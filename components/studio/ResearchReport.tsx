import Link from "next/link";
import { Icon } from "@/components/icons";
import type { Trend } from "@/lib/research";
import { Panel } from "./AnalyticsParts";

const VOLUME: Record<Trend["volume"], string> = { High: "bg-[#2ba640]", Medium: "bg-[#f9ab00]", Low: "bg-black/30 dark:bg-white/40" };

function Terms({ title, text, rows }: { title: string; text: string; rows: Trend[] }) {
  return (
    <Panel title={title}>
      <p className="-mt-2 px-6 text-[13px] text-muted">{text}</p>
      <div className="px-6 pt-3 pb-5">
        {rows.length ? (
          <table className="w-full text-[13px]">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="py-2 font-normal">Search term</th>
                <th className="w-40 py-2 font-normal">Search volume on YouTube</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.query} className="border-t border-studio-border">
                  <td className="py-2.5">
                    <Link href={`/results?search_query=${encodeURIComponent(r.query)}`} target="_blank" className="hover:underline">
                      {r.query}
                    </Link>
                    {r.gap && <span className="ml-2 rounded-sm bg-[#065fd4]/10 px-1.5 py-0.5 text-xs font-medium text-blue">Content gap</span>}
                  </td>
                  <td className="py-2.5">
                    <span className="flex items-center gap-2">
                      <span className={`size-2 rounded-full ${VOLUME[r.volume]}`} />
                      {r.volume}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="py-6 text-center text-[13px] text-muted">Not enough search data to show this report</p>
        )}
      </div>
    </Panel>
  );
}

export default function ResearchReport({ q, viewers, everyone, related }: { q: string; viewers: Trend[]; everyone: Trend[]; related: Trend[] }) {
  return (
    <div className="mt-6 space-y-6">
      <form action="/studio/analytics" className="flex max-w-[640px] items-center gap-3 rounded-full border border-studio-border bg-studio-card px-4">
        <input type="hidden" name="tab" value="research" />
        <Icon name="search" className="shrink-0 text-muted" />
        <input name="q" defaultValue={q} placeholder="Search across YouTube" className="h-11 flex-1 bg-transparent text-[15px] outline-none" />
      </form>
      {q ? (
        <Terms title={`Searches related to "${q}"`} text="What people searched on YouTube in the last 28 days" rows={related} />
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <Terms title="Your viewers' searches" text="Top searches by people who watch your channel, last 28 days" rows={viewers} />
          <Terms title="Searches across YouTube" text="Top searches on YouTube in the last 28 days" rows={everyone} />
        </div>
      )}
    </div>
  );
}
