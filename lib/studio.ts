import "server-only";
import { run } from "./db";
import { notifySubscribers } from "./notifications";
import { thumbnailUrl } from "./videos";

export async function publishIfReady(id: string) {
  const { rows } = await run(
    `update videos set published_at = ?, scheduled_at = null where id = ? and status = 'ready' and visibility = 'public'
       and published_at is null and (scheduled_at is null or scheduled_at <= ?) returning id`,
    [Date.now(), id, Date.now()],
  );
  if (rows.length) await notifySubscribers(id);
}

export async function publishScheduled() {
  const { rows } = await run("select id from videos where scheduled_at is not null and scheduled_at <= ? and status = 'ready'", [Date.now()]);
  for (const r of rows) {
    await run("update videos set visibility = 'public' where id = ?", [r.id]);
    await publishIfReady(r.id as string);
  }
}

const g = globalThis as typeof globalThis & { __ytScheduler?: ReturnType<typeof setInterval> };
export function startScheduler() {
  g.__ytScheduler ??= setInterval(() => publishScheduled().catch(() => {}), 60_000);
}

export type StudioVideo = {
  id: string;
  title: string;
  description: string;
  thumbnail: string;
  duration: number;
  isShort: boolean;
  visibility: "public" | "unlisted" | "private";
  status: "uploading" | "processing" | "ready" | "failed";
  progress: number;
  error: string | null;
  views: number;
  likes: number;
  dislikes: number;
  comments: number;
  publishedAt: number | null;
  scheduledAt: number | null;
  createdAt: number;
};

export async function studioVideos(channelId: string, shorts: boolean): Promise<StudioVideo[]> {
  const { rows } = await run(
    `select * from videos where channel_id = ? and (is_short = ? or status != 'ready') order by created_at desc`,
    [channelId, shorts ? 1 : 0],
  );
  return rows
    .filter((r) => (shorts ? Number(r.is_short) === 1 : Number(r.is_short) === 0 || r.status !== "ready"))
    .map((r) => ({
      id: r.id as string,
      title: r.title as string,
      description: r.description as string,
      thumbnail: thumbnailUrl(r.id as string, r.updated_at, "mqdefault"),
      duration: Number(r.duration),
      isShort: Boolean(r.is_short),
      visibility: r.visibility as StudioVideo["visibility"],
      status: r.status as StudioVideo["status"],
      progress: Number(r.progress),
      error: (r.error as string | null) ?? null,
      views: Number(r.views),
      likes: Number(r.likes),
      dislikes: Number(r.dislikes),
      comments: Number(r.comment_count),
      publishedAt: r.published_at == null ? null : Number(r.published_at),
      scheduledAt: r.scheduled_at == null ? null : Number(r.scheduled_at),
      createdAt: Number(r.created_at),
    }));
}

export async function ownedVideo(id: string, userId: string) {
  const { rows } = await run("select v.* from videos v join channels c on c.id = v.channel_id where v.id = ? and c.user_id = ?", [id, userId]);
  return rows[0] ?? null;
}
