import { run } from "./db";
import { newId } from "./ids";
import { thumbnailUrl } from "./videos";

const NEAR = 10;
const MIN_FRAMES = 10;
const COVERAGE = 0.6;

function bits(x: number) {
  x -= (x >>> 1) & 0x55555555;
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
  return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

function decode(json: string) {
  const hashes = JSON.parse(json) as string[];
  const out = new Uint32Array(hashes.length * 2);
  hashes.forEach((h, i) => {
    out[i * 2] = parseInt(h.slice(0, 8), 16);
    out[i * 2 + 1] = parseInt(h.slice(8), 16);
  });
  return out;
}

const informative = (f: Uint32Array, i: number) => {
  const n = bits(f[i * 2]) + bits(f[i * 2 + 1]);
  return n > 6 && n < 58;
};

export function compare(a: Uint32Array, b: Uint32Array) {
  const na = a.length / 2;
  const nb = b.length / 2;
  let best = { frames: 0, aStart: 0, bStart: 0, length: 0 };
  for (let d = -(nb - 1); d < na; d++) {
    const from = Math.max(0, d);
    const to = Math.min(na, nb + d);
    if (to - from < MIN_FRAMES) continue;
    let frames = 0;
    let first = -1;
    let last = -1;
    for (let i = from; i < to; i++) {
      const j = i - d;
      if (!informative(a, i)) continue;
      if (bits(a[i * 2] ^ b[j * 2]) + bits(a[i * 2 + 1] ^ b[j * 2 + 1]) > NEAR) continue;
      frames++;
      if (first < 0) first = i;
      last = i;
    }
    if (frames > best.frames) best = { frames, aStart: first, bStart: first - d, length: last - first + 1 };
  }
  const shorter = Math.min(na, nb);
  return best.frames >= MIN_FRAMES && best.frames >= shorter * COVERAGE ? best : null;
}

export async function scanCopyright(id: string) {
  const { rows } = await run("select id, channel_id, fingerprint, coalesce(published_at, created_at) at from videos where id = ? and fingerprint is not null", [id]);
  const me = rows[0];
  if (!me) return 0;
  const mine = decode(me.fingerprint as string);
  const others = await run(
    "select id, fingerprint, coalesce(published_at, created_at) at from videos where channel_id != ? and status = 'ready' and fingerprint is not null",
    [me.channel_id],
  );
  let found = 0;
  for (const o of others.rows) {
    const m = compare(mine, decode(o.fingerprint as string));
    if (!m) continue;
    const meFirst = Number(me.at) < Number(o.at);
    await run(
      `insert into copyright_matches (id, original_id, match_id, seconds, original_start, match_start, created_at)
       values (?, ?, ?, ?, ?, ?, ?) on conflict (original_id, match_id) do nothing`,
      [newId(), meFirst ? id : o.id, meFirst ? o.id : id, m.length, meFirst ? m.aStart : m.bStart, meFirst ? m.bStart : m.aStart, Date.now()],
    );
    found++;
  }
  return found;
}

export type MatchRow = {
  id: string;
  status: "new" | "archived" | "scheduled" | "removed" | "retracted";
  seconds: number;
  matchStart: number;
  originalStart: number;
  removalAt: number | null;
  requestedAt: number | null;
  createdAt: number;
  match: { id: string; title: string; thumbnail: string; duration: number; views: number; publishedAt: number | null; visibility: string; channel: { name: string; handle: string } };
  original: { id: string; title: string; thumbnail: string; duration: number };
};

const LISTS = {
  matches: "m.status = 'new' and b.visibility = 'public'",
  archive: "m.status = 'archived'",
  requests: "m.status in ('scheduled', 'removed', 'retracted')",
};

export async function channelMatches(channelId: string, list: keyof typeof LISTS): Promise<MatchRow[]> {
  const { rows } = await run(
    `select m.*, a.title a_title, a.updated_at a_updated, a.duration a_duration,
       b.title b_title, b.updated_at b_updated, b.duration b_duration, b.views b_views, b.published_at b_published, b.visibility b_visibility,
       c.name c_name, c.handle c_handle
     from copyright_matches m join videos a on a.id = m.original_id join videos b on b.id = m.match_id join channels c on c.id = b.channel_id
     where a.channel_id = ? and ${LISTS[list]} order by coalesce(m.requested_at, m.created_at) desc`,
    [channelId],
  );
  return rows.map((r) => ({
    id: r.id as string,
    status: r.status as MatchRow["status"],
    seconds: Number(r.seconds),
    matchStart: Number(r.match_start),
    originalStart: Number(r.original_start),
    removalAt: r.removal_at == null ? null : Number(r.removal_at),
    requestedAt: r.requested_at == null ? null : Number(r.requested_at),
    createdAt: Number(r.created_at),
    match: {
      id: r.match_id as string,
      title: r.b_title as string,
      thumbnail: thumbnailUrl(r.match_id as string, r.b_updated, "mqdefault"),
      duration: Number(r.b_duration),
      views: Number(r.b_views),
      publishedAt: r.b_published == null ? null : Number(r.b_published),
      visibility: r.b_visibility as string,
      channel: { name: r.c_name as string, handle: r.c_handle as string },
    },
    original: { id: r.original_id as string, title: r.a_title as string, thumbnail: thumbnailUrl(r.original_id as string, r.a_updated, "mqdefault"), duration: Number(r.a_duration) },
  }));
}

export async function newMatchCount(channelId: string) {
  const { rows } = await run(
    `select count(*) n from copyright_matches m join videos a on a.id = m.original_id join videos b on b.id = m.match_id
     where a.channel_id = ? and ${LISTS.matches}`,
    [channelId],
  );
  return Number(rows[0]?.n ?? 0);
}

export async function takeDown(matchId: string) {
  const { rows } = await run(
    `update copyright_matches set status = 'removed', removal_at = ?, prev_visibility = (select visibility from videos where id = match_id)
     where id = ? and status in ('new', 'archived', 'scheduled') returning match_id, original_id`,
    [Date.now(), matchId],
  );
  const r = rows[0];
  if (!r) return;
  await run("update videos set visibility = 'private', updated_at = ? where id = ?", [Date.now(), r.match_id]);
  await notifyUploader(r.match_id as string, r.original_id as string, "copyright_removed");
}

export async function notifyUploader(videoId: string, originalId: string, type: "copyright_removed" | "copyright_notice") {
  await run(
    `insert into notifications (id, user_id, type, actor_channel_id, video_id, created_at)
     select ?, c.user_id, ?, (select channel_id from videos where id = ?), v.id, ? from videos v join channels c on c.id = v.channel_id where v.id = ?`,
    [newId(), type, originalId, Date.now(), videoId],
  );
}

export async function takeDownDue() {
  const { rows } = await run("select id from copyright_matches where status = 'scheduled' and removal_at <= ?", [Date.now()]);
  for (const r of rows) await takeDown(r.id as string);
}

export async function removedBy(videoId: string) {
  const { rows } = await run(
    `select c.name from copyright_matches m join videos a on a.id = m.original_id join channels c on c.id = a.channel_id
     where m.match_id = ? and m.status = 'removed' limit 1`,
    [videoId],
  );
  return (rows[0]?.name as string | undefined) ?? null;
}
