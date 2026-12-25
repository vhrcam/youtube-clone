"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { streamStats } from "@/lib/actions/broadcast";
import { formatDuration } from "@/lib/format";
import type { LiveStats } from "@/lib/streamTypes";
import TrendChart from "../TrendChart";

const clock = (ms: number) => new Date(ms).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const count = (n: number) => n.toLocaleString("en-US");

export function useLiveStats(id: string, on: boolean) {
  const [stats, setStats] = useState<LiveStats | null>(null);
  useEffect(() => {
    if (!on) return;
    let live = true;
    const load = () => streamStats(id).then((s) => live && setStats(s), () => {});
    void load();
    const timer = setInterval(load, 10_000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [id, on]);
  return stats;
}

const facts = (s: LiveStats): [string, string][] => [
  ["Peak concurrent viewers", count(s.peak)],
  ["Total views", count(s.views)],
  ["Average view duration", formatDuration(s.averageView)],
  ["Chat messages", count(s.messages)],
  ["Likes", count(s.likes)],
  ["New subscribers", count(s.subscribers)],
];

export default function LiveAnalytics({ stats, watching }: { stats: LiveStats | null; watching: number }) {
  if (!stats) return <div className="h-[260px] rounded bg-skeleton" />;
  return (
    <div className="space-y-8">
      <section>
        <h3 className="text-[13px] text-muted">Concurrent viewers</h3>
        <p className="mt-1 mb-4 text-[32px] leading-10">{count(watching)}</p>
        {stats.points.length > 1 ? (
          <div className="max-w-[760px]">
            <TrendChart name="Concurrent viewers" values={stats.points.map((p) => p.viewers)} labels={stats.points.map((p) => clock(p.at))} />
          </div>
        ) : (
          <p className="text-[13px] text-muted">Live data shows up here once your stream starts.</p>
        )}
      </section>
      <dl className="grid max-w-[760px] grid-cols-2 gap-6 sm:grid-cols-3">
        {facts(stats).map(([label, value]) => (
          <div key={label}>
            <dt className="text-[13px] text-muted">{label}</dt>
            <dd className="mt-1 text-xl">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function StreamFinished({ id, title, onClose }: { id: string; title: string; onClose: () => void }) {
  const stats = useLiveStats(id, true);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4">
      <div role="dialog" aria-label="Stream finished" className="w-[560px] max-w-full rounded-xl bg-studio-card shadow-2xl">
        <div className="flex items-center justify-between py-3 pr-3 pl-6">
          <h2 className="text-xl font-medium">Stream finished</h2>
          <button onClick={onClose} aria-label="Close" className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
            <Icon name="close" />
          </button>
        </div>
        <div className="px-6 pb-2">
          <p className="truncate text-[15px]">{title}</p>
          <p className="mt-1 text-[13px] text-muted">{stats ? `Your stream was live for ${formatDuration(stats.seconds)}` : " "}</p>
          <dl className="mt-6 grid grid-cols-2 gap-6 sm:grid-cols-3">
            {(stats ? facts(stats) : []).map(([label, value]) => (
              <div key={label}>
                <dt className="text-[13px] text-muted">{label}</dt>
                <dd className="mt-1 text-2xl">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-[13px] text-muted">Your replay is being processed. Viewers can already watch it from the same link.</p>
        </div>
        <div className="flex justify-end gap-2 px-6 py-4">
          <button onClick={onClose} className="h-9 rounded-sm px-4 text-sm font-medium uppercase hover:bg-hover">
            Dismiss
          </button>
          <Link href={`/studio/video/${id}/edit`} className="flex h-9 items-center rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase dark:text-[#0f0f0f]">
            Edit in Studio
          </Link>
        </div>
      </div>
    </div>
  );
}
