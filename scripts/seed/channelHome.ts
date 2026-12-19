import { run } from "../../lib/db";
import { DEFAULT_SECTIONS, type HomeSection } from "../../lib/homeSections";

const FEATURED: Record<string, string[]> = {
  orbitdaily: ["spacedesk", "aboveearth", "deepfield", "redplanetfiles"],
  spacedesk: ["orbitdaily", "aboveearth", "planettalk"],
};

export async function seedChannelHomes() {
  const { rows: channels } = await run(
    `select c.id, c.handle from channels c where c.handle != 'rileycarter' and c.trailer_id is null and c.sections is null
       and (select count(*) from videos v where v.channel_id = c.id and v.is_short = 0 and v.status = 'ready' and v.visibility = 'public') >= 2`,
  );
  for (const c of channels) {
    const { rows } = await run(
      `select id, views, published_at from videos where channel_id = ? and is_short = 0 and status = 'ready' and visibility = 'public'
         and live is null and premiere_at is null`,
      [c.id],
    );
    if (rows.length < 2) continue;
    const trailer = [...rows].sort((a, b) => Number(b.views) - Number(a.views))[0].id as string;
    const featured = [...rows].sort((a, b) => Number(b.published_at) - Number(a.published_at)).find((r) => r.id !== trailer)!.id as string;
    let sections: HomeSection[] | null = null;
    const handles = FEATURED[c.handle as string];
    if (handles) {
      const { rows: found } = await run(`select id from channels where handle in (${handles.map(() => "?").join(", ")})`, handles);
      if (found.length) sections = [...DEFAULT_SECTIONS, { type: "channels", channelIds: found.map((f) => f.id as string) }];
    }
    await run("update channels set trailer_id = ?, featured_id = ?, sections = ? where id = ?", [trailer, featured, sections && JSON.stringify(sections), c.id]);
  }
  console.log(`channel home pages: ${channels.length}`);
}
