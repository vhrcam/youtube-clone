"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { formatDuration } from "@/lib/format";
import { formatMetric, reportHref } from "@/lib/insightTypes";
import type { KeyMoments as Video } from "@/lib/retention";
import { Panel } from "../AnalyticsParts";
import PreviewPlayer, { type Preview } from "../PreviewPlayer";
import { chip } from "../styles";
import ReportChart from "./ReportChart";

const KINDS = { intro: "Intro", top: "Top moments", spikes: "Spikes", dips: "Dips" };
const ABOUT = { top: "Almost no one stopped watching during these moments", spikes: "Viewers rewatched or shared these moments", dips: "Viewers skipped these moments or stopped watching" };
type Kind = keyof typeof KINDS;

const title = "Key moments for audience retention";
const percent = (share: number) => `${Math.round(share * 100)}%`;
const Empty = () => <p className="px-6 pt-4 pb-10 text-center text-sm text-muted">Not enough views to show audience retention yet</p>;

function Kinds({ kind, onPick }: { kind: Kind; onPick: (kind: Kind) => void }) {
  return (
    <div className="no-scrollbar flex gap-2 overflow-x-auto">
      {(Object.keys(KINDS) as Kind[]).map((k) => (
        <button key={k} type="button" aria-pressed={k === kind} onClick={() => onPick(k)} className={chip(k === kind)}>
          {KINDS[k]}
        </button>
      ))}
    </div>
  );
}

function Graph({ video, kind }: { video: Video; kind: Kind }) {
  const player = useRef<Preview>(null);
  const [time, setTime] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const { curve, duration, typical, marked, held, against } = video;
  const clock = (part: number) => (part / 99) * duration;
  const found = kind === "intro" ? [{ from: 0, to: Math.max(1, Math.round((30 / duration) * 99)) }] : video[kind];
  return (
    <div className="@container space-y-4">
      <div className="grid gap-5 @lg:grid-cols-[1fr_264px]">
        <div className="text-sm">
          {!marked ? (
            <p className="text-muted">Key moments are highlighted in videos that are at least 1 minute long and have at least 100 views</p>
          ) : kind === "intro" ? (
            <p>
              <b>{percent(held)}</b> of viewers are still watching at around the 0:30 mark{against && `, which is ${against}`}
            </p>
          ) : found.length ? (
            <>
              <p>{ABOUT[kind]}</p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {found.map((s) => (
                  <li key={s.from}>
                    <button type="button" onClick={() => player.current?.seek(clock(s.from))} className={`${chip(false)} tabular-nums`}>
                      {formatDuration(clock(s.from))} – {formatDuration(clock(s.to))}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-muted">This video doesn&apos;t have any {KINDS[kind].toLowerCase()} yet</p>
          )}
        </div>
        <div className="overflow-hidden rounded-lg">
          <PreviewPlayer ref={player} src={video.src} poster={video.thumbnail} duration={duration} onTime={setTime} />
        </div>
      </div>
      <ReportChart
        lines={[{ key: video.id, label: "Still watching", slot: "main", values: curve }]}
        labels={curve.map((_, part) => formatDuration(clock(part)))}
        kind="line"
        height={140}
        axis="right"
        cap={100}
        typical={typical}
        marks={marked ? found : []}
        head={Math.min(99, (time / duration) * 99)}
        format={(v) => `${v.toFixed(1)}%`}
        tick={(v) => `${Math.round(v)}%`}
        hover={hover}
        onHover={setHover}
        onPick={(part) => player.current?.seek(clock(part))}
      />
      {typical && (
        <p className="flex items-center gap-2 text-xs text-muted">
          <span className="h-2.5 w-4 rounded-sm bg-muted/40" />
          Typical retention of your latest videos of similar length
        </p>
      )}
    </div>
  );
}

export function VideoMoments({ video, average, watched, more }: { video: Video | null; average: number; watched: number; more?: string }) {
  const [kind, setKind] = useState<Kind>("intro");
  return (
    <Panel title={title} more={video ? more : undefined}>
      {video ? (
        <div className="space-y-5 px-6 pb-5">
          <p className="text-sm text-muted">Since published</p>
          <dl className="flex gap-10">
            {[
              ["Average view duration", formatMetric("average", average)],
              ["Average percentage viewed", formatMetric("percentage", watched)],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-muted">{label}</dt>
                <dd className="text-2xl leading-9 font-bold">{value}</dd>
              </div>
            ))}
          </dl>
          {video.marked && <Kinds kind={kind} onPick={setKind} />}
          <Graph video={video} kind={kind} />
        </div>
      ) : (
        <Empty />
      )}
    </Panel>
  );
}

export function ChannelMoments({ videos }: { videos: Video[] }) {
  const [kind, setKind] = useState<Kind>("intro");
  const [id, setId] = useState<string | null>(null);
  const lists: [string, Video[]][] =
    kind === "intro"
      ? [
          ["Above typical intros", videos.filter((v) => v.held >= 0.5)],
          ["Below typical intros", videos.filter((v) => v.held < 0.5)],
        ]
      : [[`Videos with ${KINDS[kind].toLowerCase()}`, videos.filter((v) => v[kind].length)]];
  const shown = lists.flatMap(([, list]) => list);
  const video = shown.find((v) => v.id === id) ?? shown[0];
  return (
    <Panel title={title} more={video && reportHref({ entity: `video:${video.id}`, special: "retention" })}>
      {videos.length ? (
        <div className="space-y-5 px-6 pt-2 pb-5">
          <Kinds kind={kind} onPick={setKind} />
          {video ? (
            <div className="grid gap-6 md:grid-cols-[248px_minmax(0,1fr)]">
              <div className="space-y-4">
                {lists.map(
                  ([name, list]) =>
                    list.length > 0 && (
                      <section key={name}>
                        <h4 className="mb-1 text-xs text-muted">{name}</h4>
                        {list.map((v) => (
                          <button key={v.id} type="button" aria-pressed={v === video} onClick={() => setId(v.id)} className={`flex w-full items-center gap-3 rounded-lg p-1.5 text-left text-sm ${v === video ? "bg-chip" : "hover:bg-hover"}`}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={v.thumbnail} alt="" className="h-9 w-16 shrink-0 rounded object-cover" />
                            <span className="line-clamp-2 flex-1">{v.title}</span>
                            <span className="tabular-nums">{kind === "intro" ? percent(v.held) : v[kind].length}</span>
                          </button>
                        ))}
                      </section>
                    ),
                )}
              </div>
              <div className="min-w-0">
                <Link href={`/studio/video/${video.id}/analytics?tab=engagement`} className="mb-3 line-clamp-1 text-sm font-medium hover:underline">
                  {video.title}
                </Link>
                <Graph key={video.id} video={{ ...video, against: null }} kind={kind} />
              </div>
            </div>
          ) : (
            <p className="py-6 text-center text-sm text-muted">None of your latest videos have {KINDS[kind].toLowerCase()} yet</p>
          )}
        </div>
      ) : (
        <Empty />
      )}
    </Panel>
  );
}
