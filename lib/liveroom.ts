import "server-only";
import { batch, run } from "./db";
import { announceViewers, viewerCount } from "./live";
import { channelEmoji, membershipsOpen } from "./memberships";
import { type LiveStats, type RoomStream, type StreamSettings, streamSettings, type StreamVisibility } from "./streamTypes";
import { requestTime } from "./time";
import { thumbnailUrl } from "./videos";

const SAMPLE_MS = 10_000;
const CHART_POINTS = 60;

type Source = StreamSettings["source"];

const toRoom = (r: Record<string, unknown>): RoomStream => ({
  id: r.id as string,
  title: r.title as string,
  description: r.description as string,
  category: r.category as string,
  visibility: r.visibility as StreamVisibility,
  thumbnail: thumbnailUrl(r.id as string, r.updated_at, "mqdefault"),
  live: r.live as RoomStream["live"],
  at: r.live_scheduled_at == null ? null : Number(r.live_scheduled_at),
  startedAt: r.live_started_at == null ? null : Number(r.live_started_at),
  endedAt: r.live_ended_at == null ? null : Number(r.live_ended_at),
  views: Number(r.views),
  likes: Number(r.likes),
  watching: viewerCount(r.id as string),
  who: r.chat_members ? "members" : r.chat_subscribers ? "subscribers" : "anyone",
  slow: Number(r.chat_slow),
  reactions: Boolean(r.chat_reactions),
  redirect: streamSettings(r.stream)!.redirect ?? null,
  settings: streamSettings(r.stream)!,
});

const asAired = (s: RoomStream): RoomStream => ({ ...s, visibility: s.settings.aired ?? s.visibility });

const first = async (where: string, args: (string | number)[]) => {
  const { rows } = await run(`select * from videos where stream is not null and ${where} limit 1`, args);
  return rows[0] ? toRoom(rows[0]) : null;
};

export const roomStream = (channelId: string, id: string) => first("id = ? and channel_id = ?", [id, channelId]);

export const currentStream = (channelId: string, source: Source) =>
  first("channel_id = ? and json_extract(stream, '$.source') = ? and (live = 'live' or (live = 'upcoming' and live_scheduled_at is null)) order by live = 'live' desc, created_at desc", [channelId, source]);

export async function lastStream(channelId: string, source: Source) {
  const stream = await first("channel_id = ? and json_extract(stream, '$.source') = ? and live = 'ended' order by live_started_at desc", [channelId, source]);
  return stream && asAired(stream);
}

export async function recentStreams(channelId: string) {
  const { rows } = await run("select * from videos where channel_id = ? and stream is not null and live = 'ended' order by live_started_at desc limit 10", [channelId]);
  return rows.map((r) => asAired(toRoom(r)));
}

export async function managedStreams(channelId: string) {
  const { rows } = await run("select * from videos where channel_id = ? and stream is not null and live in ('live', 'upcoming') order by live = 'live' desc, live_scheduled_at is null, live_scheduled_at", [channelId]);
  return rows.map(toRoom);
}

export async function sampleLive() {
  const at = Date.now();
  const { rows } = await run("select id from videos where live = 'live'");
  if (!rows.length) return;
  for (const r of rows) announceViewers(r.id as string);
  await batch(
    rows.map((r) => ({
      sql: "insert or ignore into live_samples (video_id, at, viewers, messages) values (?, ?, ?, (select count(*) from live_chat where video_id = ? and created_at > ?))",
      args: [r.id, at, viewerCount(r.id as string), r.id, at - SAMPLE_MS],
    })),
  );
}

const g = globalThis as typeof globalThis & { __ytSampler?: ReturnType<typeof setInterval> };
export function startSampling() {
  g.__ytSampler ??= setInterval(() => void sampleLive().catch(() => {}), SAMPLE_MS);
}

export async function liveStats(id: string): Promise<LiveStats | null> {
  const { rows } = await run(
    `select v.live, v.live_started_at, v.live_ended_at, v.peak_viewers, v.views, v.likes, v.duration,
       (select count(*) from live_chat m where m.video_id = v.id) messages,
       (select avg(w.watch_seconds) from video_views w where w.video_id = v.id and w.watch_seconds > 0) average,
       (select count(*) from subscriptions s where s.channel_id = v.channel_id and s.created_at >= v.live_started_at and s.created_at <= coalesce(v.live_ended_at, ?)) subscribers
     from videos v where v.id = ?`,
    [Date.now(), id],
  );
  const r = rows[0];
  if (!r) return null;
  const samples = (await run("select at, viewers from live_samples where video_id = ? order by at", [id])).rows.map((s) => ({ at: Number(s.at), viewers: Number(s.viewers) }));
  const size = Math.max(1, Math.ceil(samples.length / CHART_POINTS));
  const points = Array.from({ length: Math.ceil(samples.length / size) }, (_, i) => {
    const group = samples.slice(i * size, (i + 1) * size);
    return { at: group[0].at, viewers: Math.max(...group.map((s) => s.viewers)) };
  });
  const started = Number(r.live_started_at ?? 0);
  return {
    points,
    peak: Number(r.peak_viewers),
    views: Number(r.views),
    likes: Number(r.likes),
    messages: Number(r.messages),
    averageView: Number(r.average ?? 0),
    subscribers: started ? Number(r.subscribers) : 0,
    seconds: r.live === "ended" ? Number(r.duration) : started ? (Date.now() - started) / 1000 : 0,
  };
}

type Channel = { id: string; handle: string; name: string; avatar: string | null };

export async function roomProps({ id, handle, name, avatar }: Channel) {
  const [now, members, list] = await Promise.all([requestTime(), membershipsOpen(id), channelEmoji(id)]);
  return { channel: { id, handle, name, avatar }, members, emojiSet: { channelId: id, channel: { name, avatar }, list, member: true }, now };
}
