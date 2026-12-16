import "server-only";
import { run } from "./db";
import { CARD_COLUMNS, progressColumn, toCard } from "./videos";

export async function reportedVideos(userId: string) {
  const { rows } = await run(
    `select ${CARD_COLUMNS}, ${progressColumn(userId)} position, r.reason, r.created_at reported_at
     from reports r join videos v on v.id = r.video_id join channels c on c.id = v.channel_id
     where r.user_id = ? and r.video_id is not null order by r.created_at desc`,
    [userId],
  );
  return rows.map((r) => ({ ...toCard(r), reason: r.reason as string, reportedAt: Number(r.reported_at) }));
}
