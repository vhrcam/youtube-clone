import { autoCaptions } from "../../lib/autocaptions";
import { run } from "../../lib/db";

export async function seedAutoCaptions() {
  const { rows } = await run(
    `select v.id from videos v where v.status = 'ready' and v.duration > 0
       and not exists (select 1 from captions c where c.video_id = v.id and c.auto = 1) order by v.published_at desc`,
  );
  let made = 0;
  for (const r of rows) {
    const ok = await autoCaptions(r.id as string).catch((e: Error) => {
      console.error(`auto captions ${r.id} failed:`, e.message);
      return false;
    });
    if (ok) made++;
  }
  console.log(`auto captions: ${made} new of ${rows.length}`);
}
