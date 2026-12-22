"use client";

import { Icon } from "@/components/icons";
import { formatDuration } from "@/lib/format";
import type { Health } from "@/lib/streamTypes";

const STATUS: Record<Health["status"], { label: string; dot: string }> = {
  good: { label: "Excellent connection", dot: "bg-[#2ba640]" },
  ok: { label: "Good connection", dot: "bg-[#f4b400]" },
  bad: { label: "Poor connection", dot: "bg-[#cc0000]" },
  noData: { label: "No data", dot: "bg-[#909090]" },
};

export function HealthChip({ health }: { health: Health }) {
  const { label, dot } = STATUS[health.status];
  return (
    <span className="flex items-center gap-2 text-[13px]">
      <span className={`size-2 rounded-full ${dot}`} />
      {label}
    </span>
  );
}

export type HealthNote = { at: number; status: Health["status"]; reason: string; text: string };

const time = (ms: number) => new Date(ms).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit" });

const kbps = (n: number) => `${Math.round(n).toLocaleString("en-US")} Kbps`;

export function healthNotes(health: Health, at: number): HealthNote[] {
  if (health.status === "noData") return [{ at, status: "noData", reason: "No data", text: "YouTube isn't receiving any video from you." }];
  if (!health.issues.length) return [{ at, status: "good", reason: "Excellent connection", text: "Your stream is healthy." }];
  return health.issues.map((i) => ({ at, status: i.severity === "error" ? "bad" : "ok", reason: i.reason, text: i.text }));
}

export const sameHealth = (a: Health, b: Health) => a.status === b.status && a.issues.map((i) => i.type).join() === b.issues.map((i) => i.type).join();

export default function StreamHealth({ health, notes, now }: { health: Health; notes: HealthNote[]; now: number }) {
  const { video, audio } = health;
  const facts = [
    ["Video", video && [video.codec || "Unknown codec", `${video.width} x ${video.height}`, `${video.fps} fps`, kbps(video.kbps)].join(" • ")],
    ["Keyframe frequency", video?.keyframe && `${video.keyframe.toFixed(1)} seconds`],
    ["Audio", audio && [audio.codec || "Unknown codec", kbps(audio.kbps), ...(audio.rate ? [`${audio.rate / 1000} kHz`] : []), audio.channels === 1 ? "Mono" : "Stereo"].join(" • ")],
    ["Source", health.software],
    ["Connected for", health.since && formatDuration(Math.max(0, (now - health.since) / 1000))],
  ].filter(([, value]) => value);
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
      <section>
        <h3 className="text-[15px] font-medium">Stream status</h3>
        <ul className="mt-3 divide-y divide-studio-border border-y border-studio-border">
          {notes.map((n, i) => (
            <li key={`${n.at}-${i}`} className="flex gap-4 py-3 text-[13px]">
              <span className="w-[84px] shrink-0 text-muted tabular-nums">{time(n.at)}</span>
              <Icon name={n.status === "good" ? "check" : "info"} size={20} className={`shrink-0 ${n.status === "good" ? "text-[#2ba640]" : n.status === "bad" ? "text-[#cc0000]" : n.status === "ok" ? "text-[#b06000] dark:text-[#f4b400]" : "text-muted"}`} />
              <span>
                <span className="block font-medium">{n.reason}</span>
                <span className="block text-muted">{n.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
      <dl className="space-y-4 text-[13px]">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-muted">{label}</dt>
            <dd className="mt-0.5 break-words">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
