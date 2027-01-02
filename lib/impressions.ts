import "server-only";
import { markShown } from "./abTests";
import { batch, run } from "./db";

export const SURFACES = ["browse", "search", "suggested", "channel", "playlist"];

const today = () => new Date().setHours(0, 0, 0, 0);

export async function countPostImpressions(ids: string[]) {
  await batch(ids.map((id) => ({ sql: "insert into post_impressions (post_id, day, count) select id, ?, 1 from posts where id = ? on conflict (post_id, day) do update set count = count + 1", args: [today(), id] })));
}

export async function countElement(videoId: string, elementId: string, clicked: boolean) {
  const column = clicked ? "clicked" : "shown";
  await run(
    `insert into element_stats (video_id, element_id, day, ${column}) select e.video_id, ?, ?, 1 from end_screens e, json_each(e.elements) j where e.video_id = ? and j.value ->> 'id' = ?
     on conflict (video_id, element_id, day) do update set ${column} = ${column} + 1`,
    [elementId, today(), videoId, elementId],
  );
}

export async function countImpressions(items: { id: string; ab?: string }[], source: string, viewerId: string | null) {
  const now = Date.now();
  await batch(
    items.map(({ id }) => ({
      sql: `insert into impressions (video_id, day, source, count, first_at) select id, ?, ?, 1, ? from videos where id = ?
            on conflict (video_id, day, source) do update set count = count + 1`,
      args: [today(), source, now, id],
    })),
  );
  for (const { id, ab } of items) if (ab) await markShown(id, ab, viewerId);
}
