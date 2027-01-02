import "server-only";
import { markShown } from "./abTests";
import { batch, run } from "./db";

export const SURFACES = ["browse", "search", "suggested", "channel", "playlist"];

const today = () => new Date().setHours(0, 0, 0, 0);

export async function countPostImpressions(ids: string[]) {
  await batch(ids.map((id) => ({ sql: "insert into post_impressions (post_id, day, count) select id, ?, 1 from posts where id = ? on conflict (post_id, day) do update set count = count + 1", args: [today(), id] })));
}

const CARD = "select 1 from info_cards t, json_each(t.cards) j where t.video_id = v.id and j.value ->> 'id' = ?";
const ELEMENTS: Record<string, string> = {
  end: "select 1 from end_screens t, json_each(t.elements) j where t.video_id = v.id and j.value ->> 'id' = ?",
  card: CARD,
  teaser: CARD,
  product: "select 1 from video_products t where t.video_id = v.id and t.product_id = ?",
  clip: "select 1 from clips t where t.video_id = v.id and t.id = ?",
  share: "select ?",
};

// Things on a video that people see or click: "card:ID", "product:ID", "share:", or an end screen element's own id.
export async function countElement(videoId: string, element: string, clicked: boolean) {
  const [kind, id] = element.includes(":") ? element.split(":") : ["end", element];
  if (!Object.hasOwn(ELEMENTS, kind)) return;
  const column = clicked ? "clicked" : "shown";
  await run(
    `insert into element_stats (video_id, element_id, day, ${column}) select v.id, ?, ?, 1 from videos v where v.id = ? and exists (${ELEMENTS[kind]})
     on conflict (video_id, element_id, day) do update set ${column} = ${column} + 1`,
    [kind === "share" ? "share:" : element, today(), videoId, id],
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
