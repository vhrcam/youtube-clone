import { run } from "./db";
import { newId } from "./ids";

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
