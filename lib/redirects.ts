import "server-only";
import { run } from "./db";
import { thumbnailUrl } from "./videos";

export type RedirectTarget = { id: string; title: string; channel: string; thumbnail: string; live: boolean; at: number | null };

const OPEN = "v.visibility = 'public' and (v.live = 'live' or (v.live = 'upcoming' and v.live_scheduled_at is not null) or v.premiere_at + v.duration * 1000 > ?1)";
const COLUMNS = "select v.id, v.title, v.updated_at, v.live, coalesce(v.live_scheduled_at, v.premiere_at) at, c.name channel from videos v join channels c on c.id = v.channel_id";

const toTarget = (r: Record<string, unknown>): RedirectTarget => ({
  id: r.id as string,
  title: r.title as string,
  channel: r.channel as string,
  thumbnail: thumbnailUrl(r.id as string, r.updated_at, "mqdefault"),
  live: r.live === "live",
  at: r.at == null ? null : Number(r.at),
});

export async function redirectTargets(channelId: string, userId: string, except = "") {
  const { rows } = await run(
    `${COLUMNS} where ${OPEN} and v.id != ?4 and (v.channel_id = ?2 or v.channel_id in (select channel_id from subscriptions where user_id = ?3))
     order by v.live = 'live' desc, at limit 20`,
    [Date.now(), channelId, userId, except],
  );
  return rows.map(toTarget);
}

export async function redirectTarget(id: string | null | undefined) {
  if (!id) return null;
  const { rows } = await run(`${COLUMNS} where ${OPEN} and v.id = ?2`, [Date.now(), id]);
  return rows[0] ? toTarget(rows[0]) : null;
}
