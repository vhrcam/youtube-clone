import "server-only";
import { bit, decode, overlap, tell } from "./copyright";
import type { ContentClaim, Dispute, Issue } from "./copyrightTypes";
import { run } from "./db";
import { newId } from "./ids";
import { videoDir } from "./media";
import path from "./path";
import { findSound, soundprint } from "./soundprint";
import { BLOCKS } from "./videos";

export const HOLD = 5 * 86_400_000;
const SCENES = 4;

const soundOf = (id: string) => soundprint(path.join(videoDir(id), "hls", "master.m3u8"));

// Looks for other channels' protected songs and films in a video, and drops claims an edit has fixed.
export async function findClaims(id: string) {
  const { rows } = await run("select channel_id, fingerprint from videos where id = ? and blocked_by is null", [id]);
  const me = rows[0];
  if (!me) return;
  const [originals, before] = await Promise.all([
    run("select id, channel_id, match_policy, fingerprint from videos where match_policy is not null and status = 'ready' and channel_id != ?", [me.channel_id]),
    run("select id, reference_id, status from content_claims where video_id = ?", [id]),
  ]);
  const sound = await soundOf(id);
  for (const o of originals.rows) {
    const known = before.rows.find((c) => c.reference_id === o.id);
    const heard = findSound(await soundOf(o.id as string), sound);
    const seen = me.fingerprint && o.fingerprint ? overlap(decode(o.fingerprint as string), decode(me.fingerprint as string), SCENES) : null;
    if (heard || seen) {
      const start = Math.min(heard?.start ?? Infinity, seen?.bStart ?? Infinity);
      const end = Math.max(heard ? heard.start + heard.length : 0, seen ? seen.bStart + seen.length : 0);
      const now = Date.now();
      await run(
        `insert into content_claims (id, video_id, reference_id, channel_id, kind, start, seconds, policy, due, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         on conflict (video_id, reference_id) do update set kind = excluded.kind, start = excluded.start, seconds = excluded.seconds`,
        [newId(), id, o.id, o.channel_id, heard && seen ? "both" : heard ? "audio" : "video", start, end - start, o.match_policy, now + HOLD, now],
      );
      if (!known) await tell(me.channel_id, "copyright_claim", o.channel_id, id);
    } else if (known && known.status !== "released") {
      await run("delete from content_claims where id = ?", [known.id]);
      await payOut(id);
      await tell(me.channel_id, "copyright_claim_gone", o.channel_id, id);
    }
  }
}

// Ad money on a claimed video is held while any claim on it can still change hands.
export async function payOut(videoId: string) {
  await run(
    `update ad_serves set host_channel_id = coalesce(
         (select channel_id from content_claims where video_id = ?1 and status != 'released' order by created_at limit 1),
         (select c.id from videos v join channels c on c.id = v.channel_id where v.id = ?1 and c.partner = 'partner'))
     where host_video_id = ?1 and host_channel_id is null and not exists (select 1 from content_claims where video_id = ?1 and due is not null)`,
    [videoId],
  );
}

export async function release(id: string) {
  const { rows } = await run(
    "update content_claims set status = 'released', due = null where id = ? and status != 'released' returning video_id, channel_id, (select channel_id from videos where id = video_id) uploader_id",
    [id],
  );
  const c = rows[0];
  if (!c) return;
  await payOut(c.video_id as string);
  await tell(c.uploader_id, "copyright_claim_released", c.channel_id, c.video_id);
}

const UNANSWERED = "not exists (select 1 from removal_requests q where q.video_id = k.video_id and q.channel_id = k.channel_id and q.status = 'scheduled')";

export async function settleClaims() {
  const { rows } = await run(`select id, status, video_id from content_claims k where due <= ? and ${UNANSWERED}`, [Date.now()]);
  for (const r of rows) {
    if (r.status === "disputed" || r.status === "appealed") {
      await release(r.id as string);
      continue;
    }
    await run("update content_claims set due = null where id = ?", [r.id]);
    await payOut(r.video_id as string);
  }
}

const common = (r: Record<string, unknown>) => ({
  id: r.id as string,
  kind: r.kind as ContentClaim["kind"],
  title: r.title as string,
  policy: r.policy as ContentClaim["policy"],
  start: Number(r.start),
  end: Number(r.start) + Number(r.seconds),
  due: r.due == null ? null : Number(r.due),
});

export async function contentClaims(videoId: string): Promise<ContentClaim[]> {
  const { rows } = await run(
    `select k.*, ${BLOCKS} blocks, r.title, o.name owner from content_claims k join videos v on v.id = k.video_id join videos r on r.id = k.reference_id join channels o on o.id = k.channel_id
     where k.video_id = ? and k.status != 'released' order by k.start`,
    [videoId],
  );
  return rows.map((r) => ({ ...common(r), status: r.status as ContentClaim["status"], owner: r.owner as string, blocks: Boolean(r.blocks) }));
}

export const hasReferences = async (channelId: string) => (await run("select 1 from videos where channel_id = ? and match_policy is not null limit 1", [channelId])).rows.length > 0;

export async function claimIssues(channelId: string): Promise<Issue[]> {
  const { rows } = await run(
    `select k.*, r.title, v.id v_id, v.title v_title, v.updated_at v_updated, v.duration v_duration, c.name, c.handle
     from content_claims k join videos r on r.id = k.reference_id join videos v on v.id = k.video_id join channels c on c.id = v.channel_id
     where k.channel_id = ? and k.status in ('disputed', 'appealed') and ${UNANSWERED} order by k.due`,
    [channelId],
  );
  return rows.map((r) => ({
    ...common(r),
    originalId: r.reference_id as string,
    appeal: r.status === "appealed",
    dispute: JSON.parse(r.dispute as string) as Dispute,
    video: bit(r, "v"),
    channel: { name: r.name as string, handle: r.handle as string },
  }));
}
