import "server-only";
import { markShown } from "./abTests";
import { batch } from "./db";

export const SURFACES = ["browse", "search", "suggested", "channel", "playlist"];

export async function countImpressions(items: { id: string; ab?: string }[], source: string, viewerId: string | null) {
  const now = Date.now();
  const day = new Date(now).setHours(0, 0, 0, 0);
  await batch(
    items.map(({ id }) => ({
      sql: `insert into impressions (video_id, day, source, count, first_at) select id, ?, ?, 1, ? from videos where id = ?
            on conflict (video_id, day, source) do update set count = count + 1`,
      args: [day, source, now, id],
    })),
  );
  for (const { id, ab } of items) if (ab) await markShown(id, ab, viewerId);
}
