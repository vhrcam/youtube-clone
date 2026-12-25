import Link from "next/link";
import { Icon } from "@/components/icons";
import Thumbnail from "@/components/video/Thumbnail";
import { formatAgo, formatViews } from "@/lib/format";
import type { Trend } from "@/lib/research";
import { researchHref, type ResearchQuery } from "@/lib/researchTypes";
import type { VideoCard } from "@/lib/videos";
import { Panel } from "./AnalyticsParts";
import ResearchFilters from "./insights/ResearchFilters";

type Idea = VideoCard & { score: number | null };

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

function IdeaCard({ video, query, now }: { video: Idea; query: ResearchQuery; now: number }) {
  return (
    <article>
      <Link href={video.isShort ? `/shorts/${video.id}` : `/watch?v=${video.id}`} target="_blank" className="group block">
        <Thumbnail src={video.thumbnail} duration={video.duration} progress={null} rounded="rounded-lg" />
        <h3 className="mt-2 line-clamp-2 text-sm leading-5 font-medium group-hover:underline">{video.title}</h3>
      </Link>
      <p className="mt-1 text-xs leading-[18px] text-muted">
        {video.channel.name}
        <br />
        {formatViews(video.views)} • {formatAgo(video.publishedAt, now)}
      </p>
      <div className="mt-2 flex items-center gap-3 text-xs font-medium">
        {video.score != null && (
          <span
            title={`${video.score.toFixed(1)}x the views this channel's ${video.isShort ? "Shorts" : "videos"} usually get`}
            className={`rounded-md px-2 py-1 ${video.score >= 1.1 ? "bg-[#2ba640]/15 text-[#137333] dark:text-[#6dd58c]" : "bg-chip text-muted"}`}
          >
            {video.score < 0.1 ? "<0.1" : video.score.toFixed(1)}x
          </span>
        )}
        <Link href={researchHref({ ...query, q: "", like: video.id })} className="text-blue hover:underline">
          More like this
        </Link>
      </div>
    </article>
  );
}

export default function ResearchReport({ query, seed, videos, viewers, everyone, related, now }: { query: ResearchQuery; seed?: string; videos: Idea[]; viewers: Trend[]; everyone: Trend[]; related: Trend[]; now: number }) {
  const { q, mine, filters } = query;
  return (
    <div className="mt-6">
      <form action="/studio/analytics" className="flex max-w-[640px] items-center gap-3 rounded-full border border-studio-border bg-studio-card px-4 focus-within:border-blue">
        {Object.entries({ tab: "research", ...filters, ...(mine && { mine: "1" }) }).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        <Icon name="search" className="shrink-0 text-muted" />
        <input name="q" key={q} defaultValue={q} placeholder="Search for video ideas" aria-label="Search for video ideas" className="h-11 min-w-0 flex-1 bg-transparent text-[15px] outline-none" />
      </form>
      <ResearchFilters query={query} />
      <div className="mt-8 mb-4 flex flex-wrap items-baseline gap-x-4">
        <h2 className="text-xl font-medium">{seed ? `More like “${seed}”` : q ? `Videos about “${q}”` : "Getting more views than usual"}</h2>
        {(seed || q) && (
          <Link href={researchHref({ ...query, q: "", like: null })} className="text-sm font-medium text-blue hover:underline">
            Clear
          </Link>
        )}
      </div>
      {videos.length ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-x-4 gap-y-8">
          {videos.map((v) => (
            <IdeaCard key={v.id} video={v} query={query} now={now} />
          ))}
        </div>
      ) : (
        <p className="rounded-lg border border-studio-border bg-studio-card py-14 text-center text-sm text-muted">No videos match. Try fewer filters.</p>
      )}
      <div className="mt-10 grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
        {q ? (
          <Terms title={`Searches related to “${q}”`} text="What people searched on YouTube in the last 28 days" rows={related} />
        ) : (
          <>
            <Terms title="Your viewers' searches" text="Top searches by people who watch your channel, last 28 days" rows={viewers} />
            <Terms title="Searches across YouTube" text="Top searches on YouTube in the last 28 days" rows={everyone} />
          </>
        )}
      </div>
    </div>
  );
}
