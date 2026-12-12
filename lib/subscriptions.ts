import "server-only";
import { run } from "./db";
import { mediaUrl } from "./media";
import { PUBLIC } from "./videos";

export type Notify = "all" | "personalized" | "none";

export async function subscription(userId: string | null | undefined, channelId: string): Promise<Notify | null> {
  if (!userId) return null;
  const { rows } = await run("select notify from subscriptions where user_id = ? and channel_id = ?", [userId, channelId]);
  return (rows[0]?.notify as Notify) ?? null;
}

export async function guideSubscriptions(userId: string) {
  const { rows } = await run(
    `select c.id, c.handle, c.name, c.avatar_id,
       (select max(v.published_at) from videos v where v.channel_id = c.id and ${PUBLIC}) latest,
       exists (select 1 from videos v where v.channel_id = c.id and ${PUBLIC}
         and v.published_at > strftime('%s', 'now') * 1000 - 7 * 86400000
         and not exists (select 1 from watch_history h where h.user_id = s.user_id and h.video_id = v.id)) fresh
     from subscriptions s join channels c on c.id = s.channel_id
     where s.user_id = ? order by latest desc nulls last, c.name collate nocase`,
    [userId],
  );
  return rows.map((r) => ({
    id: r.id as string,
    handle: r.handle as string,
    name: r.name as string,
    avatar: mediaUrl(r.avatar_id as string | null),
    fresh: Boolean(r.fresh),
  }));
}
