import Link from "next/link";
import type { acrossFormats, introHolds, liveAudiences } from "@/lib/analytics";
import type { Post } from "@/lib/posts";
import { Panel } from "../AnalyticsParts";

const count = (n: number) => Math.round(n).toLocaleString("en-US");
const percent = (n: number) => `${(n * 100).toFixed(1)}%`;

const Empty = ({ children }: { children: string }) => <p className="px-6 pt-4 pb-10 text-center text-sm text-muted">{children}</p>;

type Item = { id: string; title: string; thumbnail: string; short?: boolean };

export function VideoCell({ id, title, thumbnail, short = false, tab }: Item & { tab?: string }) {
  return (
    <Link href={`/studio/video/${id}/analytics${tab ? `?tab=${tab}` : ""}`} className="flex min-w-0 items-center gap-3 hover:underline">
      <span className="flex w-16 shrink-0 justify-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={thumbnail} alt="" className={`h-9 rounded object-cover ${short ? "w-5" : "w-16"}`} />
      </span>
      <span className="line-clamp-2">{title}</span>
    </Link>
  );
}

export function Table<T extends { id: string }>({ name, cell, columns, rows }: { name: string; cell: (row: T) => React.ReactNode; columns: [string, (row: T) => React.ReactNode][]; rows: T[] }) {
  return (
    <div className="overflow-x-auto px-6 pb-3">
      <table className="w-full min-w-[420px] text-sm">
        <thead>
          <tr className="text-xs text-muted">
            <th className="py-2 text-left font-normal">{name}</th>
            {columns.map(([label]) => (
              <th key={label} className="py-2 pl-4 text-right font-normal">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-t border-studio-border">
              <td className="w-3/5 py-2">{cell(r)}</td>
              {columns.map(([label, value]) => (
                <td key={label} className="py-2 pl-4 text-right tabular-nums">
                  {value(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PublishedContent({ counts: [videos, shorts, live, posts] }: { counts: number[] }) {
  return (
    <Panel title="Published content">
      <dl className="grid grid-cols-2 gap-4 px-6 pb-5">
        {(
          [
            ["Videos", videos],
            ["Shorts", shorts],
            ["Live streams", live],
            ["Posts", posts],
          ] as const
        ).map(([label, n]) => (
          <div key={label}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="text-2xl leading-8 font-bold">{count(n)}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

export function AcrossFormats({ viewers: { all, video, short, live, several } }: { viewers: Awaited<ReturnType<typeof acrossFormats>> }) {
  return (
    <Panel title="Viewers across formats">
      {all ? (
        <div className="px-6 pb-5 text-sm">
          {(
            [
              ["Videos", video],
              ["Shorts", short],
              ["Live", live],
              ["More than one format", several],
            ] as const
          ).map(([label, n]) => (
            <div key={label} className="py-2">
              <p className="flex justify-between">
                <span>{label}</span>
                <span>
                  {count(n)} <span className="text-muted">({percent(n / all)})</span>
                </span>
              </p>
              <div className="mt-1 h-1.5 rounded-full bg-chip">
                <div className={`h-full rounded-full ${label === "More than one format" ? "bg-[var(--viz-3)]" : "bg-[var(--viz-main)]"}`} style={{ width: percent(n / all) }} />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Empty>Not enough views to show this report</Empty>
      )}
    </Panel>
  );
}

export function KeyMoments({ typical, videos }: Awaited<ReturnType<typeof introHolds>>) {
  const against = (held: number) => (held > typical + 0.05 ? "Above typical" : held < typical - 0.05 ? "Below typical" : "Typical");
  return (
    <Panel title="Key moments for audience retention">
      {videos.length ? (
        <>
          <p className="px-6 pb-2 text-sm text-muted">{percent(typical)} of viewers are typically still watching at 0:30 in your {videos.length} latest videos</p>
          <Table
            name="Intro"
            cell={VideoCell}
            rows={videos}
            columns={[
              ["Still watching at 0:30", (v) => percent(v.held)],
              ["Compared to your videos", (v) => against(v.held)],
            ]}
          />
        </>
      ) : (
        <Empty>Not enough views to show audience retention yet</Empty>
      )}
    </Panel>
  );
}

export function TopPosts({ posts }: { posts: (Post & { impressions: number })[] }) {
  return (
    <Panel title="Top posts">
      {posts.length ? (
        <Table
          name="Post"
          cell={(p) => (
            <Link href={`/post/${p.id}`} className="flex min-w-0 items-center gap-3 hover:underline">
              {p.cover && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.cover} alt="" className="size-9 shrink-0 rounded object-cover" />
              )}
              <span className="line-clamp-2">{p.text || "Post"}</span>
            </Link>
          )}
          rows={posts}
          columns={[
            ["Impressions", (p) => count(p.impressions)],
            ["Likes", (p) => count(p.likes)],
            ["Votes", (p) => (p.poll ? count(p.poll.total) : "–")],
          ]}
        />
      ) : (
        <Empty>No posts yet</Empty>
      )}
    </Panel>
  );
}

export function ConcurrentViewers({ streams }: { streams: Awaited<ReturnType<typeof liveAudiences>> }) {
  return (
    <Panel title="Concurrent viewers">
      {streams.length ? (
        <Table
          name="Live stream"
          cell={VideoCell}
          rows={streams}
          columns={[
            ["Peak", (s) => count(s.peak)],
            ["Average", (s) => count(s.average)],
          ]}
        />
      ) : (
        <Empty>No live streams in this period</Empty>
      )}
    </Panel>
  );
}
