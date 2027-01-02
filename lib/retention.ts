import "server-only";
import type { InStatement } from "@libsql/client";

export const loyaltyOf = (months: number) => (months > 5 ? "regular" : months ? "casual" : "fresh");

export const partAt = (seconds: number, duration: number) => Math.min(99, Math.floor((seconds / duration) * 100));

export const groupsOf = (view: Record<string, unknown>, paid = "display") => [
  view.source === "ad" ? paid : "organic",
  view.subscribed ? "subscribed" : "unsubscribed",
  loyaltyOf(Number(view.months)),
];

// Counts the hundredths of a video someone played, in total and for the groups of viewers they belong to.
export function played(videoId: string, groups: string[], parts: number[], starts: number[]): InStatement[] {
  if (!parts.length) return [];
  const list = JSON.stringify(parts);
  return [
    {
      sql: `insert into retention (video_id, bucket, count, started)
            select ?, p.value, count(*), (select count(*) from json_each(?) s where s.value = p.value) from json_each(?) p group by p.value
            on conflict (video_id, bucket) do update set count = count + excluded.count, started = started + excluded.started`,
      args: [videoId, JSON.stringify(starts), list],
    },
    {
      sql: `insert into retention_by (video_id, segment, bucket, count)
            select ?, g.value, p.value, count(*) from json_each(?) g, json_each(?) p group by g.value, p.value
            on conflict (video_id, segment, bucket) do update set count = count + excluded.count`,
      args: [videoId, JSON.stringify(groups), list],
    },
  ];
}

export function average(list: number[], at: number, radius: number) {
  const near = list.slice(Math.max(0, at - radius), at + radius + 1);
  return near.reduce((sum, n) => sum + n, 0) / near.length;
}
