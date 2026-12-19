import { formatCount } from "@/lib/format";

type PremiereCard = { premiereAt?: number | null; duration: number; watching?: number; liveAt?: number | null };

export function premiereState(video: PremiereCard, now: number) {
  if (video.liveAt != null) return "upcoming" as const;
  if (video.premiereAt == null) return null;
  if (now < video.premiereAt) return "upcoming" as const;
  return now < video.premiereAt + video.duration * 1000 ? ("premiering" as const) : null;
}

export const premiereDate = (ms: number) =>
  new Date(ms).toLocaleString("en-US", { month: "numeric", day: "numeric", year: "2-digit", hour: "numeric", minute: "2-digit" });

export function premiereMeta(video: PremiereCard, now: number) {
  const state = premiereState(video, now);
  if (state === "upcoming" && video.liveAt != null) return `${formatCount(video.watching ?? 0)} waiting • Scheduled for ${premiereDate(video.liveAt!)}`;
  if (state === "upcoming") return `${formatCount(video.watching ?? 0)} waiting • Premieres ${premiereDate(video.premiereAt!)}`;
  if (state === "premiering") return `${formatCount(video.watching ?? 0)} watching • Premiering now`;
  return null;
}
