import "server-only";
import { withTests } from "./abTests";
import { run } from "./db";
import { restrictedFilter } from "./restricted";
import { mediaUrl } from "./media";
import { localizeChannels } from "./translations";
import { CARD_COLUMNS, LISTED, progressColumn, PUBLIC, toCard } from "./videos";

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
     where s.user_id = ? and c.hidden_at is null order by latest desc nulls last, c.name collate nocase`,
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

export async function subscriptionFeed(userId: string, { shorts = false, limit = 60 } = {}) {
  const { rows } = await run(
    `select ${CARD_COLUMNS}, ${progressColumn(userId)} position
     from subscriptions s join videos v on v.channel_id = s.channel_id join channels c on c.id = v.channel_id
     where s.user_id = ? and ${LISTED} and v.notify_subscribers = 1 and v.is_short = ? and ${await restrictedFilter()} order by v.published_at desc limit ?`,
    [userId, shorts ? 1 : 0, limit],
  );
  return withTests(rows.map(toCard), userId);
}

export type SubscribedChannel = { id: string; handle: string; name: string; avatar: string | null; description: string; subscriberCount: number; verified: boolean; notify: Notify };

export async function subscribedChannels(userId: string, sort: "relevant" | "activity" | "az" = "relevant"): Promise<SubscribedChannel[]> {
  const order = {
    relevant: "(select count(*) from watch_history h join videos w on w.id = h.video_id where h.user_id = s.user_id and w.channel_id = c.id) desc, latest desc",
    activity: "latest desc",
    az: "c.name collate nocase",
  }[sort];
  const { rows } = await run(
    `select c.id, c.handle, c.name, c.avatar_id, c.description, c.subscriber_count, c.verified, s.notify,
       (select max(v.published_at) from videos v where v.channel_id = c.id and ${PUBLIC}) latest
     from subscriptions s join channels c on c.id = s.channel_id where s.user_id = ? and c.hidden_at is null order by ${order}`,
    [userId],
  );
  const channels = rows.map((r) => ({
    id: r.id as string,
    handle: r.handle as string,
    name: r.name as string,
    avatar: mediaUrl(r.avatar_id as string | null),
    description: r.description as string,
    subscriberCount: Number(r.subscriber_count),
    verified: Boolean(r.verified),
    notify: r.notify as Notify,
  }));
  const shown = await localizeChannels(channels);
  return sort === "az" ? shown.sort((a, b) => a.name.localeCompare(b.name)) : shown;
}
