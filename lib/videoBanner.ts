import "server-only";
import { MIN_BANNER } from "./bannerTypes";
import { run } from "./db";
import { notify } from "./notifications";

export const BANNERABLE = `v.status = 'ready' and v.visibility in ('public', 'unlisted') and coalesce(v.live, 'ended') = 'ended' and v.is_short = 0 and v.made_for_kids = 0
  and v.age_restricted = 0 and v.duration >= ${MIN_BANNER} and abs(v.width * 9.0 / (v.height * 16) - 1) < 0.02 and not exists (select 1 from movies m where m.video_id = v.id)`;

export const BANNER = `(select v.id from videos v where v.id = c.banner_video and v.channel_id = c.id and v.duration * 1000 >= c.banner_end and ${BANNERABLE})`;

export async function settleBanners() {
  const { rows } = await run(`select c.id, c.user_id from channels c where c.banner_end is not null and ${BANNER} is null`);
  for (const r of rows) {
    const { rowsAffected } = await run("update channels set banner_video = null, banner_start = null, banner_end = null where id = ? and banner_end is not null", [r.id as string]);
    if (rowsAffected) await notify({ userId: r.user_id as string, type: "banner_gone", actorChannelId: null });
  }
}
