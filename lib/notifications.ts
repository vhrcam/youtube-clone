import "server-only";
import { run } from "./db";
import { newId } from "./ids";

export type NotificationType = "upload" | "comment_reply" | "comment_heart" | "comment_mention" | "video_comment";

export async function notify({
  userId,
  type,
  actorChannelId,
  videoId = null,
  commentId = null,
}: {
  userId: string;
  type: NotificationType;
  actorChannelId: string | null;
  videoId?: string | null;
  commentId?: string | null;
}) {
  if (actorChannelId) {
    const { rows } = await run("select user_id from channels where id = ?", [actorChannelId]);
    if (rows[0]?.user_id === userId) return;
  }
  await run(
    "insert into notifications (id, user_id, type, actor_channel_id, video_id, comment_id, created_at) values (?, ?, ?, ?, ?, ?, ?)",
    [newId(), userId, type, actorChannelId, videoId, commentId, Date.now()],
  );
}

export async function notifySubscribers(videoId: string) {
  const { rows } = await run("select channel_id from videos where id = ?", [videoId]);
  const channelId = rows[0]?.channel_id as string | undefined;
  if (!channelId) return;
  const subs = await run("select user_id from subscriptions where channel_id = ? and notify != 'none'", [channelId]);
  for (const s of subs.rows) await notify({ userId: s.user_id as string, type: "upload", actorChannelId: channelId, videoId });
}
