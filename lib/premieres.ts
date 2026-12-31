import "server-only";
import { run } from "./db";
import { publish } from "./live";
import { membersToTell } from "./memberships";
import { notify } from "./notifications";

export const INSTANT_COUNTDOWN = 120_000;

export function premiereWindow(v: Record<string, unknown>, now: number) {
  if (v.premiere_at == null) return null;
  const start = Number(v.premiere_at);
  const end = start + Number(v.duration ?? 0) * 1000;
  return now < start ? "upcoming" : now < end ? "premiering" : null;
}

export async function hasReminder(userId: string | null | undefined, videoId: string) {
  if (!userId) return false;
  const { rows } = await run("select 1 from premiere_reminders where user_id = ? and video_id = ?", [userId, videoId]);
  return rows.length > 0;
}

export async function remindSoon() {
  const now = Date.now();
  const soon = now + 30 * 60_000;
  const { rows } = await run(
    `update videos set reminder_sent = 1 where reminder_sent = 0 and visibility in ('public', 'members')
       and ((premiere_at > ? and premiere_at <= ?) or (live = 'upcoming' and live_scheduled_at > ? and live_scheduled_at <= ?))
     returning id, channel_id, live, visibility, member_levels`,
    [now, soon, now, soon],
  );
  for (const r of rows) {
    const members = r.visibility === "members";
    const told = members
      ? await membersToTell(r.channel_id as string, r.member_levels)
      : (await run("select user_id from premiere_reminders where video_id = ?", [r.id])).rows.map((u) => u.user_id as string);
    for (const userId of told) await notify({ userId, type: r.live === "upcoming" ? "live_soon" : "premiere_soon", actorChannelId: r.channel_id as string, videoId: r.id as string, members });
  }
}

export async function startPremieres() {
  const { rows } = await run(
    `update videos set premiere_notified = 1, published_at = premiere_at
     where premiere_at <= ? and premiere_notified = 0 and published_at is not null and visibility = 'public' and status = 'ready'
     returning id, channel_id`,
    [Date.now()],
  );
  for (const r of rows) {
    const { rows: users } = await run(
      `select user_id from premiere_reminders where video_id = ?
       union select user_id from subscriptions where channel_id = ? and notify != 'none'`,
      [r.id, r.channel_id],
    );
    for (const u of users) await notify({ userId: u.user_id as string, type: "premiere", actorChannelId: r.channel_id as string, videoId: r.id as string });
    publish(`live:${r.id}`, "premiere", { id: r.id });
  }
}
