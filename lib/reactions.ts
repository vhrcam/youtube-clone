import "server-only";
import { batch, run } from "./db";

export type Reaction = 1 | -1 | 0;

export async function videoReaction(userId: string | null | undefined, videoId: string): Promise<Reaction> {
  if (!userId) return 0;
  const { rows } = await run("select value from video_reactions where video_id = ? and user_id = ?", [videoId, userId]);
  return Number(rows[0]?.value ?? 0) as Reaction;
}

export async function setVideoReaction(userId: string, videoId: string, value: Reaction) {
  const old = await videoReaction(userId, videoId);
  if (old === value) return;
  await batch([
    value
      ? {
          sql: `insert into video_reactions (video_id, user_id, value, created_at) values (?, ?, ?, ?)
                on conflict (video_id, user_id) do update set value = excluded.value, created_at = excluded.created_at`,
          args: [videoId, userId, value, Date.now()],
        }
      : { sql: "delete from video_reactions where video_id = ? and user_id = ?", args: [videoId, userId] },
    {
      sql: "update videos set likes = max(0, likes + ?), dislikes = max(0, dislikes + ?) where id = ?",
      args: [(value === 1 ? 1 : 0) - (old === 1 ? 1 : 0), (value === -1 ? 1 : 0) - (old === -1 ? 1 : 0), videoId],
    },
  ]);
}
