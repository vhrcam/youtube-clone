import type { Contact, Counter, Reported, RequestStatus, Work } from "./copyrightTypes";
import { run } from "./db";
import { newId } from "./ids";
import { notify, type NotificationType } from "./notifications";
import { BLOCKED_FOR, CLAIMED, thumbnailUrl } from "./videos";

const NEAR = 10;
const NEW_SCENE = 16;
const MIN_FRAMES = 10;
const COVERAGE = 0.6;
const WHOLE = 0.9;
const DAY = 86_400_000;

function bits(x: number) {
  x -= (x >>> 1) & 0x55555555;
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
  return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

export function decode(json: string) {
  const hashes = JSON.parse(json) as string[];
  const out = new Uint32Array(hashes.length * 2);
  hashes.forEach((h, i) => {
    out[i * 2] = parseInt(h.slice(0, 8), 16);
    out[i * 2 + 1] = parseInt(h.slice(8), 16);
  });
  return out;
}

const gap = (a: Uint32Array, i: number, b: Uint32Array, j: number) => bits(a[i * 2] ^ b[j * 2]) + bits(a[i * 2 + 1] ^ b[j * 2 + 1]);

const informative = (f: Uint32Array, i: number) => {
  const n = bits(f[i * 2]) + bits(f[i * 2 + 1]);
  return n > 6 && n < 58;
};

function varied(f: Uint32Array, frames: number[], scenes: number) {
  const seen: number[] = [];
  return frames.some((i) => {
    if (seen.every((k) => gap(f, k, f, i) > NEW_SCENE)) seen.push(i);
    return seen.length >= scenes;
  });
}

// The longest part two videos share. Plain skies all look alike, so "scenes" asks for that many different pictures in it.
export function overlap(a: Uint32Array, b: Uint32Array, scenes = 1) {
  const na = a.length / 2;
  const nb = b.length / 2;
  let best = null;
  for (let d = -(nb - 1); d < na; d++) {
    const from = Math.max(0, d);
    const to = Math.min(na, nb + d);
    if (to - from < MIN_FRAMES) continue;
    const same: number[] = [];
    for (let i = from; i < to; i++) if (informative(a, i) && gap(a, i, b, i - d) <= NEAR) same.push(i);
    if (same.length < MIN_FRAMES || same.length <= (best?.frames ?? 0)) continue;
    const length = same.at(-1)! - same[0] + 1;
    if (same.length >= length * COVERAGE && varied(a, same, scenes)) best = { frames: same.length, aStart: same[0], bStart: same[0] - d, length };
  }
  return best;
}

function compare(a: Uint32Array, b: Uint32Array) {
  const best = overlap(a, b);
  return best && best.frames >= (Math.min(a.length, b.length) / 2) * COVERAGE ? best : null;
}

const HELD = "('removed', 'countered')";
const HAS_TOOL = "(c.partner = 'partner' or exists (select 1 from removal_requests q where q.channel_id = c.id))";

export async function tell(channelId: unknown, type: NotificationType, actorChannelId: unknown, videoId: unknown) {
  const { rows } = await run("select user_id from channels where id = ?", [channelId as string]);
  if (rows[0]) await notify({ userId: rows[0].user_id as string, type, actorChannelId: actorChannelId as string, videoId: videoId as string });
}

async function addMatch(channelId: string, originalId: string, matchId: string, seconds: number, originalStart: number, matchStart: number, requestId: string | null = null) {
  await run(
    `insert into copyright_matches (id, channel_id, original_id, match_id, request_id, seconds, original_start, match_start, created_at)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?) on conflict do nothing`,
    [newId(), channelId, originalId, matchId, requestId, seconds, originalStart, matchStart, Date.now()],
  );
}

export async function tellMatches(videoId: string) {
  const { rows } = await run(
    `select c.id, v.channel_id from copyright_matches m join videos v on v.id = m.match_id join channels c on c.id = m.channel_id
     where m.match_id = ?1 and m.status = 'new' and v.visibility = 'public' and ${HAS_TOOL}
       and not exists (select 1 from notifications n where n.user_id = c.user_id and n.type = 'copyright_match' and n.video_id = ?1)`,
    [videoId],
  );
  for (const r of rows) await tell(r.id, "copyright_match", r.channel_id, videoId);
}

async function preventCopy(id: string, channelId: string, frames: Uint32Array) {
  const { rows } = await run(
    `select id, channel_id, uploader_id, video_id, original_id, fingerprint from removal_requests
     where prevent = 1 and status in ${HELD} and fingerprint is not null and channel_id != ? and video_id is not ?`,
    [channelId, id],
  );
  for (const r of rows) {
    const removed = decode(r.fingerprint as string);
    const m = compare(removed, frames);
    if (!m) continue;
    if (m.length >= (WHOLE * Math.max(removed.length, frames.length)) / 2) {
      await run("update videos set blocked_by = ?, visibility = 'private', scheduled_at = null, updated_at = ? where id = ?", [r.id, Date.now(), id]);
      await run("update removal_requests set prevented = prevented + 1 where id = ?", [r.id]);
      await run("delete from copyright_matches where match_id = ?", [id]);
      await tell(channelId, "copyright_blocked", r.channel_id, id);
      return true;
    }
    if (r.video_id && !r.original_id) await addMatch(r.channel_id as string, r.video_id as string, id, m.length, m.aStart, m.bStart, r.id as string);
  }
  return false;
}

export async function scanCopyright(id: string) {
  const { rows } = await run("select channel_id, fingerprint, coalesce(published_at, created_at) at from videos where id = ? and fingerprint is not null and blocked_by is null", [id]);
  const me = rows[0];
  if (!me) return;
  const frames = decode(me.fingerprint as string);
  if (await preventCopy(id, me.channel_id as string, frames)) return;
  const others = await run(
    `select id, channel_id, fingerprint, coalesce(published_at, created_at) at from videos v
     where channel_id != ? and status = 'ready' and fingerprint is not null and blocked_by is null
       and not exists (select 1 from removal_requests r where r.video_id = v.id and r.status in ${HELD}) order by at`,
    [me.channel_id],
  );
  for (const o of others.rows) {
    const m = compare(frames, decode(o.fingerprint as string));
    if (!m) continue;
    if (Number(o.at) < Number(me.at)) {
      await addMatch(o.channel_id as string, o.id as string, id, m.length, m.bStart, m.aStart);
      break;
    }
    await addMatch(me.channel_id as string, id, o.id as string, m.length, m.aStart, m.bStart);
  }
  await tellMatches(id);
}

export const hasMatchTool = async (channelId: string) => (await run(`select ${HAS_TOOL} tool from channels c where c.id = ?`, [channelId])).rows[0]?.tool === 1;

type Bit = { id: string; title: string; thumbnail: string; duration: number };
export type MatchRow = {
  id: string;
  seconds: number;
  percent: number;
  matchStart: number;
  originalStart: number;
  match: Bit & { views: number; publishedAt: number; channel: { id: string; name: string; handle: string; subscribers: number } };
  original: Bit & { channel: string };
};

export const bit = (r: Record<string, unknown>, p: string): Bit => ({
  id: r[`${p}_id`] as string,
  title: r[`${p}_title`] as string,
  thumbnail: thumbnailUrl(r[`${p}_id`] as string, r[`${p}_updated`], "mqdefault"),
  duration: Number(r[`${p}_duration`]),
});

export async function channelMatches(channelId: string, status: "new" | "archived", { ids, requestId }: { ids?: string[]; requestId?: string } = {}): Promise<MatchRow[]> {
  const { rows } = await run(
    `select m.id, m.seconds, m.original_start, m.match_start, a.id a_id, a.title a_title, a.updated_at a_updated, a.duration a_duration, o.name a_channel,
       b.id b_id, b.title b_title, b.updated_at b_updated, b.duration b_duration, b.views, coalesce(b.published_at, b.created_at) at, c.id c_id, c.name, c.handle, c.subscriber_count
     from copyright_matches m join videos a on a.id = m.original_id join channels o on o.id = a.channel_id
       join videos b on b.id = m.match_id join channels c on c.id = b.channel_id
     where m.channel_id = ?1 and m.status = ?2 and b.visibility = 'public'
       and (?3 is null or m.id in (select value from json_each(?3)))
       and (?4 is null or m.request_id = ?4 or m.original_id = (select original_id from removal_requests where id = ?4 and channel_id = ?1))
     order by m.created_at desc`,
    [channelId, status, ids ? JSON.stringify(ids) : null, requestId ?? null],
  );
  return rows.map((r) => ({
    id: r.id as string,
    seconds: Number(r.seconds),
    percent: Math.min(100, Math.round((Number(r.seconds) / Math.max(1, Number(r.b_duration))) * 100)),
    matchStart: Number(r.match_start),
    originalStart: Number(r.original_start),
    match: { ...bit(r, "b"), views: Number(r.views), publishedAt: Number(r.at), channel: { id: r.c_id as string, name: r.name as string, handle: r.handle as string, subscribers: Number(r.subscriber_count) } },
    original: { ...bit(r, "a"), channel: r.a_channel as string },
  }));
}

export async function ownVideos(channel: { id: string; name: string }) {
  const { rows } = await run("select id v_id, title v_title, updated_at v_updated, duration v_duration from videos where channel_id = ? and status = 'ready' and blocked_by is null order by coalesce(published_at, created_at) desc limit 200", [channel.id]);
  return rows.map((r) => ({ ...bit(r, "v"), channel: channel.name }));
}

export async function reportable(videoId: string, channelId: string): Promise<Omit<Reported, "work" | "originalId"> | { error: string }> {
  const { rows } = await run(
    `select v.id b_id, v.title b_title, v.updated_at b_updated, v.duration b_duration, v.channel_id, c.name,
       exists (select 1 from removal_requests r where r.video_id = v.id and r.channel_id = ? and r.status in ('scheduled', 'removed', 'countered')) sent
     from videos v join channels c on c.id = v.channel_id where v.id = ? and v.status = 'ready' and v.visibility in ('public', 'unlisted')`,
    [channelId, videoId],
  );
  const r = rows[0];
  if (!r) return { error: "This video isn't available" };
  if (r.channel_id === channelId) return { error: "This is your own video" };
  if (r.sent) return { error: "You already asked to remove this video" };
  return { ...bit(r, "b"), channel: r.name as string };
}

export type RemovalRequest = {
  id: string;
  status: RequestStatus;
  title: string;
  video: { id: string; thumbnail: string } | null;
  channel: { name: string; handle: string };
  work: Work;
  removalAt: number;
  createdAt: number;
  prevent: boolean;
  prevented: number;
  matches: number;
  counter: Counter | null;
};

export async function removalRequests(channelId: string): Promise<RemovalRequest[]> {
  const { rows } = await run(
    `select r.*, c.name, c.handle, v.updated_at, (select count(*) from copyright_matches m join videos b on b.id = m.match_id
         where m.channel_id = r.channel_id and m.status = 'new' and b.visibility = 'public' and (m.request_id = r.id or m.original_id = r.original_id)) matches
     from removal_requests r join channels c on c.id = r.uploader_id left join videos v on v.id = r.video_id
     where r.channel_id = ? order by r.created_at desc`,
    [channelId],
  );
  return rows.map((r) => ({
    id: r.id as string,
    status: r.status as RequestStatus,
    title: r.title as string,
    video: r.video_id ? { id: r.video_id as string, thumbnail: thumbnailUrl(r.video_id as string, r.updated_at, "mqdefault") } : null,
    channel: { name: r.name as string, handle: r.handle as string },
    work: JSON.parse(r.work as string) as Work,
    removalAt: Number(r.removal_at),
    createdAt: Number(r.created_at),
    prevent: Boolean(r.prevent),
    prevented: Number(r.prevented),
    matches: Number(r.matches),
    counter: r.counter ? (JSON.parse(r.counter as string) as Counter) : null,
  }));
}

export async function lastContact(channelId: string) {
  const { rows } = await run("select contact from removal_requests where channel_id = ? order by created_at desc limit 1", [channelId]);
  return rows[0] ? (JSON.parse(rows[0].contact as string) as Contact) : null;
}

export type SentMessage = { id: string; text: string; at: number; video: Bit; channel: { name: string; handle: string } };

export async function sentMessages(channelId: string): Promise<SentMessage[]> {
  const { rows } = await run(
    `select m.id, m.text, m.created_at, v.id v_id, v.title v_title, v.updated_at v_updated, v.duration v_duration, c.name, c.handle
     from copyright_messages m join videos v on v.id = m.video_id join channels c on c.id = v.channel_id where m.channel_id = ? order by m.created_at desc`,
    [channelId],
  );
  return rows.map((r) => ({ id: r.id as string, text: r.text as string, at: Number(r.created_at), video: bit(r, "v"), channel: { name: r.name as string, handle: r.handle as string } }));
}

export async function takeDown(requestId: string) {
  const { rows } = await run(
    `update removal_requests set status = 'removed', removal_at = ?, prev_visibility = (select visibility from videos where id = video_id),
       fingerprint = (select fingerprint from videos where id = video_id)
     where id = ? and status = 'scheduled' and video_id is not null returning video_id, channel_id, uploader_id`,
    [Date.now(), requestId],
  );
  const r = rows[0];
  if (!r) return;
  await run("delete from content_claims where video_id = ? and channel_id = ?", [r.video_id, r.channel_id]);
  await run("update videos set visibility = 'private', scheduled_at = null, updated_at = ? where id = ?", [Date.now(), r.video_id]);
  await tell(r.uploader_id, "copyright_removed", r.channel_id, r.video_id);
}

export async function giveBack(requestId: string, status: "retracted" | "reinstated") {
  const { rows } = await run(
    "update removal_requests set status = ?, prevent = 0 where id = ? and status in ('scheduled', 'removed', 'countered') returning video_id, channel_id, uploader_id, prev_visibility",
    [status, requestId],
  );
  const r = rows[0];
  if (!r?.video_id) return;
  const held = await run(`select 1 from removal_requests where video_id = ? and status in ${HELD}`, [r.video_id]);
  if (r.prev_visibility && !held.rows.length) await run("update videos set visibility = ?, updated_at = ? where id = ?", [r.prev_visibility, Date.now(), r.video_id]);
  await tell(r.uploader_id, "copyright_restored", r.channel_id, r.video_id);
}

export async function settleRemovals() {
  const { rows } = await run(
    `select id, status from removal_requests where (status = 'scheduled' and removal_at <= ?1 and video_id is not null)
       or (status = 'countered' and json_extract(counter, '$.due') <= ?1)`,
    [Date.now()],
  );
  for (const r of rows) await (r.status === "scheduled" ? takeDown(r.id as string) : giveBack(r.id as string, "reinstated"));
}

export type Claim = { id: string; status: RequestStatus; owner: string; email: string; work: Work; removalAt: number; counter: Counter | null; others: { id: string; title: string }[] };

const claim = (r: Record<string, unknown>): Claim => {
  const { owner, email } = JSON.parse(r.contact as string) as Contact;
  return {
    id: r.id as string,
    status: r.status as RequestStatus,
    owner,
    email,
    work: JSON.parse(r.work as string) as Work,
    removalAt: Number(r.removal_at),
    counter: r.counter ? (JSON.parse(r.counter as string) as Counter) : null,
    others: JSON.parse((r.others as string | undefined) ?? "[]") as Claim["others"],
  };
};

export async function videoClaims(videoId: string) {
  const [requests, letters] = await Promise.all([
    run(
      `select r.*, (select json_group_array(json_object('id', o.id, 'title', o.title)) from removal_requests o join videos v on v.id = o.video_id
           where o.channel_id = r.channel_id and o.uploader_id = r.uploader_id and o.created_at = r.created_at and o.status = 'removed' and o.id != r.id) others
       from removal_requests r where r.video_id = ? order by r.created_at desc`,
      [videoId],
    ),
    run("select m.id, m.text, m.created_at, c.name from copyright_messages m join channels c on c.id = m.channel_id where m.video_id = ? order by m.created_at desc", [videoId]),
  ]);
  return {
    claims: requests.rows.map(claim),
    letters: letters.rows.map((r) => ({ id: r.id as string, text: r.text as string, at: Number(r.created_at), from: r.name as string })),
  };
}

export type Strike = Claim & { title: string; videoId: string | null; expiresAt: number | null };

export async function strikes(channelId: string, now: number): Promise<Strike[]> {
  const { rows } = await run(
    `select r.*, c.copyright_school from removal_requests r join channels c on c.id = r.uploader_id
     where r.uploader_id = ? and r.status in ${HELD} order by r.removal_at desc`,
    [channelId],
  );
  return rows
    .map((r) => ({
      ...claim(r),
      title: r.title as string,
      videoId: r.video_id as string | null,
      expiresAt: r.copyright_school == null ? null : Math.max(Number(r.copyright_school), Number(r.removal_at)) + 90 * DAY,
    }))
    .filter((s) => s.expiresAt === null || s.expiresAt > now);
}

export const CLAIM = `case when v.blocked_by is not null then 'blocked' else coalesce((select case r.status when 'scheduled' then 'scheduled' else 'removed' end from removal_requests r
  where r.video_id = v.id and r.status in ('scheduled', 'removed', 'countered') order by r.status = 'scheduled' limit 1), iif(${BLOCKED_FOR} is not null, 'claim_blocked', iif(${CLAIMED}, 'claimed', null))) end`;

export async function removedBy(videoId: string) {
  const { rows } = await run(
    `select json_extract(r.contact, '$.owner') owner from videos v join removal_requests r on r.id = v.blocked_by or (r.video_id = v.id and r.status in ${HELD}) where v.id = ? limit 1`,
    [videoId],
  );
  return (rows[0]?.owner as string | undefined) ?? null;
}
