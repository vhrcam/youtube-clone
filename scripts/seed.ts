import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { access, mkdir, readdir, readFile, rename, stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as WebStream } from "node:stream/web";
import { promisify } from "node:util";
import { channelId, newId } from "../lib/ids";
import { batch, placeholders, run } from "../lib/db";
import { FREE_HYPES, HYPE_DAYS, hypePoints } from "../lib/hype";
import { audioFile, mediaFile, saveImage, UPLOADS } from "../lib/media";
import { hashPassword } from "../lib/password";
import { fingerprint, grabFrame, probe, processVideo, videoDir } from "../lib/transcode";
import { indexVideo } from "../lib/videos";
import { EFFECTS, TRACKS } from "./seed/audio";
import { seedChannelHomes } from "./seed/channelHome";
import { seedEndScreens } from "./seed/endscreens";
import { seedAutoCaptions } from "./seed/captions";
import { seedMemberships } from "./seed/memberships";
import { seedPodcasts } from "./seed/podcasts";
import { seedPromotions } from "./seed/promotions";
import { seedSearches } from "./seed/searches";
import { seedWatermarks } from "./seed/watermarks";
import { poster, sticker, tee } from "./seed/merch";
import { CHANNELS, PASSWORD, PEOPLE, PLAYLISTS, POSTS, VIDEOS, type SeedVideo, type Source } from "./seed/catalog";

const exec = promisify(execFile);
const SOURCES = path.join(UPLOADS, "seed");
const UA = { "User-Agent": "youtube-clone-seed/1.0 (local development)" };
const exists = (file: string) => access(file).then(() => true, () => false);
const SEED_START = Date.now();
const freshDates = new Map<string, number>();
const publishedAt = (v: SeedVideo) => (v.fresh == null ? Date.parse(v.published) : (freshDates.get(v.id) ?? SEED_START - v.fresh * 86_400_000));
const slug = (s: string) => s.replace(/[^\w-]+/g, "_").slice(0, 90);

const active = new Map<string, number>();
const resting = new Map<string, number>();
const waiting = new Map<string, (() => void)[]>();

async function limited<T>(host: string, job: () => Promise<T>) {
  const limit = host.endsWith("archive.org") ? 3 : host.endsWith("wikimedia.org") ? 1 : 4;
  while ((active.get(host) ?? 0) >= limit) await new Promise<void>((resolve) => waiting.set(host, [...(waiting.get(host) ?? []), resolve]));
  active.set(host, (active.get(host) ?? 0) + 1);
  try {
    return await job();
  } finally {
    active.set(host, (active.get(host) ?? 1) - 1);
    waiting.get(host)?.shift()?.();
  }
}

async function download(url: string, file: string) {
  if (await exists(file)) return file;
  await mkdir(path.dirname(file), { recursive: true });
  const part = `${file}.part`;
  const host = new URL(url).host;
  return limited(host, async () => {
    for (let attempt = 1; ; attempt++) {
      if ((resting.get(host) ?? 0) > Date.now()) throw new Error(`${host} is rate limiting downloads, run the seed again later`);
      try {
        const have = await stat(part).then((s) => s.size, () => 0);
        const res = await fetch(url, { headers: { ...UA, ...(have ? { Range: `bytes=${have}-` } : {}) } });
        if (res.status === 429) {
          resting.set(host, Date.now() + 30 * 60_000);
          continue;
        }
        if (res.status === 416) break;
        if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
        await pipeline(Readable.fromWeb(res.body as WebStream), createWriteStream(part, { flags: res.status === 206 ? "a" : "w" }));
        break;
      } catch (e) {
        if (attempt >= 6) throw new Error(`Download failed: ${url} (${(e as Error).message})`);
        await new Promise((r) => setTimeout(r, attempt * 10_000));
      }
    }
    await rename(part, file);
    console.log(`  downloaded ${path.basename(file)}`);
    return file;
  });
}

async function nasaAssets(id: string) {
  const res = await fetch(`https://images-api.nasa.gov/asset/${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error(`NASA asset list failed for ${id}: HTTP ${res.status}`);
  const json = (await res.json()) as { collection: { items: { href: string }[] } };
  return json.collection.items.map((i) => new URL(i.href.replace(/^http:/, "https:")).href);
}

let commonsTurn = Promise.resolve();

async function commonsUrl(file: string, height: number) {
  const turn = commonsTurn.then(() => new Promise<void>((r) => setTimeout(r, 1500)));
  commonsTurn = turn;
  await turn;
  const api = "commons.wikimedia.org";
  if ((resting.get(api) ?? 0) > Date.now()) throw new Error(`${api} is rate limiting lookups, run the seed again later`);
  const params = new URLSearchParams({ action: "query", format: "json", prop: "videoinfo", viprop: "url|size|derivatives", titles: `File:${file}` });
  const res = await fetch(`https://${api}/w/api.php?${params}`, { headers: UA });
  if (res.status === 429) resting.set(api, Date.now() + 30 * 60_000);
  if (!res.ok) throw new Error(`Commons lookup failed for ${file}: HTTP ${res.status}`);
  const pages = ((await res.json()) as { query: { pages: Record<string, { videoinfo?: { url: string; height: number; derivatives: { src: string; height: number; transcodekey?: string }[] }[] }> } }).query.pages;
  const info = Object.values(pages)[0]?.videoinfo?.[0];
  if (!info) throw new Error(`No Commons file ${file}`);
  const pick = info.derivatives.filter((d) => d.transcodekey?.endsWith(".webm") && d.height <= height).sort((a, b) => b.height - a.height)[0];
  return info.height <= height || !pick ? info.url : pick.src;
}

const sources = new Map<string, Promise<{ video: string; srt: string | null }>>();

function fetchSource(source: Source) {
  const key = "nasa" in source ? `${source.nasa}~${source.size}` : "commons" in source ? `commons/${source.commons}` : `${source.archive}/${source.file}`;
  if (!sources.has(key)) {
    sources.set(
      key,
      (async () => {
        if ("nasa" in source) {
          const assets = await nasaAssets(source.nasa);
          const mp4 = assets.find((a) => a.endsWith(`~${source.size}.mp4`)) ?? assets.find((a) => a.endsWith("~medium.mp4"));
          if (!mp4) throw new Error(`No mp4 for ${source.nasa}`);
          const srt = assets.find((a) => a.endsWith(".srt"));
          const base = path.join(SOURCES, slug(source.nasa));
          const [video, captions] = await Promise.all([download(mp4, `${base}~${source.size}.mp4`), srt ? download(srt, `${base}.srt`) : null]);
          return { video, srt: captions };
        }
        if ("commons" in source) {
          const base = `commons-${slug(source.commons.replace(/\.\w+$/, ""))}`;
          const have = (await readdir(SOURCES).catch(() => [] as string[])).find((f) => f.startsWith(`${base}.`) && !f.endsWith(".part"));
          if (have) return { video: path.join(SOURCES, have), srt: null };
          const url = await commonsUrl(source.commons, source.height ?? 1080);
          const ext = path.extname(new URL(url).pathname) || ".webm";
          return { video: await download(url, path.join(SOURCES, `${base}${ext}`)), srt: null };
        }
        const url = `https://archive.org/download/${source.archive}/${source.file.split("/").map(encodeURIComponent).join("/")}`;
        return { video: await download(url, path.join(SOURCES, `${source.archive}-${path.basename(source.file)}`)), srt: null };
      })(),
    );
  }
  return sources.get(key)!;
}

async function makeShort(src: string, v: SeedVideo) {
  const out = path.join(SOURCES, `short-${v.id}.mp4`);
  if (await exists(out)) return out;
  const { duration } = await probe(src);
  const length = Math.min(v.short!.length, duration);
  const start = Math.max(0, Math.min(v.short!.start, duration - length));
  await exec("ffmpeg", [
    "-v", "error", "-y", "-ss", String(start), "-t", String(length), "-i", src,
    "-vf", "crop=trunc(ih*9/32)*2:ih,scale=720:1280,setsar=1",
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", `${out}.part.mp4`,
  ]);
  await rename(`${out}.part.mp4`, out);
  return out;
}

async function ensureUser(email: string, first: string, last: string, created: number, hash: string) {
  const { rows } = await run("select id from users where email = ?", [email]);
  if (rows[0]) return rows[0].id as string;
  const id = randomUUID();
  const year = 1975 + Math.floor(Math.random() * 30);
  const birthday = `${year}-${String(1 + Math.floor(Math.random() * 12)).padStart(2, "0")}-${String(1 + Math.floor(Math.random() * 28)).padStart(2, "0")}`;
  await run(
    "insert into users (id, email, password_hash, first_name, last_name, birthday, gender, created_at) values (?, ?, ?, ?, ?, ?, 'Rather not say', ?)",
    [id, email, hash, first, last, birthday, created],
  );
  return id;
}

async function ensureChannel(c: { id: string; userId: string; handle: string; name: string; description: string; verified: boolean; subscribers: number; created: number; country: string | null; links: string }) {
  await run(
    `insert into channels (id, user_id, handle, name, description, links, country, verified, subscriber_count, partner, created_at)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     on conflict (id) do update set name = excluded.name, description = excluded.description, links = excluded.links,
       country = excluded.country, verified = excluded.verified, subscriber_count = excluded.subscriber_count, partner = coalesce(excluded.partner, channels.partner)`,
    [c.id, c.userId, c.handle, c.name, c.description, c.links, c.country, c.verified ? 1 : 0, c.subscribers, c.subscribers >= 1000 ? "partner" : null, c.created],
  );
}

async function seedVideo(v: SeedVideo, channelIds: Map<string, string>) {
  const { video, srt } = await fetchSource(v.source);
  const src = v.short ? await makeShort(video, v) : video;
  const now = Date.now();
  await run(
    `insert into videos (id, channel_id, title, description, visibility, status, category, tags, license, views, likes, dislikes,
       published_at, created_at, updated_at, file_name)
     values (?, ?, ?, ?, 'public', 'uploading', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     on conflict (id) do update set title = excluded.title, description = excluded.description, category = excluded.category,
       tags = excluded.tags, license = excluded.license, views = excluded.views, likes = excluded.likes,
       dislikes = excluded.dislikes, published_at = excluded.published_at, updated_at = excluded.updated_at`,
    [
      v.id, channelIds.get(v.channel)!, v.title, v.description, v.category, JSON.stringify(v.tags), v.license === "cc" ? "cc" : "youtube",
      v.views, v.likes, v.dislikes, publishedAt(v), publishedAt(v), now, path.basename(src),
    ],
  );
  const { rows } = await run("select status, qualities, fingerprint from videos where id = ?", [v.id]);
  if (rows[0]?.status !== "ready") {
    const started = Date.now();
    await processVideo(v.id, src);
    console.log(`  processed ${v.id} "${v.title}" in ${Math.round((Date.now() - started) / 1000)} s`);
  } else if (!rows[0].fingerprint) {
    await fingerprint(v.id, Math.min(...(JSON.parse(rows[0].qualities as string) as number[])));
  }
  await run("update videos set thumb = ? where id = ?", [`auto${v.thumb ?? 2}`, v.id]);
  if (v.live) {
    await run(
      "update videos set live = 'ended', live_started_at = published_at, live_ended_at = published_at + cast(duration * 1000 as integer) where id = ?",
      [v.id],
    );
  }
  if (v.captions && srt && (await stat(srt)).size > 200) {
    const dir = path.join(videoDir(v.id), "captions");
    await mkdir(dir, { recursive: true });
    await exec("ffmpeg", ["-v", "error", "-y", "-i", srt, path.join(dir, "en.vtt")]);
    await run(
      `insert into captions (id, video_id, lang, label, path, auto, created_at) values (?, ?, 'en', 'English', ?, 0, ?)
       on conflict (id) do nothing`,
      [`${v.id}-en`, v.id, `videos/${v.id}/captions/en.vtt`, now],
    );
  }
  await indexVideo(v.id);
}

const TOPIC_ICONS = {
  music: ["0 0 24 24", "M11 2.766v10.99a4.5 4.5 0 101.994 3.976L13 17.5V9.2l5.485 3.292A1 1 0 0020 11.634V6.966a1 1 0 00-.485-.857l-7-4.2A1 1 0 0011 2.766Zm2 4.102V4.533l5 3v2.335l-5-3ZM8.5 15a2.5 2.5 0 110 5.001A2.5 2.5 0 018.5 15Z"],
  sports: ["0 -960 960 960", "M280-120v-80h160v-124q-49-11-87.5-41.5T296-442q-75-9-125.5-65.5T120-640v-40q0-33 23.5-56.5T200-760h80v-80h400v80h80q33 0 56.5 23.5T840-680v40q0 76-50.5 132.5T664-442q-18 46-56.5 76.5T520-324v124h160v80H280Zm0-408v-152h-80v40q0 38 22 68.5t58 43.5Zm285 93q35-35 35-85v-240H360v240q0 50 35 85t85 35q50 0 85-35Zm115-93q36-13 58-43.5t22-68.5v-40h-80v152Zm-200-52Z"],
  shopping: ["0 -960 960 960", "M240-80q-33 0-56.5-23.5T160-160v-480q0-33 23.5-56.5T240-720h80q0-66 47-113t113-47q66 0 113 47t47 113h80q33 0 56.5 23.5T800-640v480q0 33-23.5 56.5T720-80H240Zm0-80h480v-480h-80v80q0 17-11.5 28.5T600-520q-17 0-28.5-11.5T560-560v-80H400v80q0 17-11.5 28.5T360-520q-17 0-28.5-11.5T320-560v-80h-80v480Zm160-560h160q0-33-23.5-56.5T480-800q-33 0-56.5 23.5T400-720ZM240-160v-480 480Z"],
};

const topicAvatar = ([viewBox, d]: string[]) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800"><rect width="800" height="800" fill="#ff0033"/><svg x="220" y="220" width="360" height="360" viewBox="${viewBox}"><path fill="#ffffff" d="${d}"/></svg></svg>`,
  );

async function channelArt() {
  for (const c of CHANNELS) {
    const { rows } = await run("select user_id, avatar_id, banner_id from channels where id = ?", [c.id]);
    const r = rows[0];
    if (c.icon && !r.avatar_id) {
      const image = await saveImage(topicAvatar(TOPIC_ICONS[c.icon]), r.user_id as string, { width: 800, height: 800, cover: true }, "seed/art");
      await run("update channels set avatar_id = ? where id = ?", [image.id, c.id]);
    }
    for (const [kind, spec, size] of [
      ["avatar", c.avatar, { width: 800, height: 800, cover: true }],
      ["banner", c.banner, { width: 2560, height: 1440, cover: true }],
    ] as const) {
      if (!spec || r[`${kind}_id`]) continue;
      const video = VIDEOS.find((v) => v.id === spec.video)!;
      const file = await fetchSource(video.source).then((f) => f.video, () => null);
      if (!file) continue;
      const image = await saveImage(await grabFrame(file, spec.at), r.user_id as string, size, "seed/art");
      await run(`update channels set ${kind}_id = ? where id = ?`, [image.id, c.id]);
    }
  }
}

function rng(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const SOURCES_LONG: [string, number][] = [["browse", 0.38], ["suggested", 0.3], ["search", 0.16], ["channel", 0.08], ["playlist", 0.05], ["direct", 0.03]];
const SOURCES_SHORT: [string, number][] = [["shorts", 0.82], ["browse", 0.08], ["channel", 0.05], ["search", 0.03], ["direct", 0.02]];

async function seedAnalytics(seeded: Set<string>) {
  const DAY = 86_400_000;
  const now = Date.now();
  let made = 0;
  for (const v of VIDEOS) {
    if (!seeded.has(v.id)) continue;
    const { rows } = await run("select max(created_at) last, (select duration from videos where id = ?) duration from video_views where video_id = ? and viewer = 'seed'", [v.id, v.id]);
    const last = rows[0].last == null ? null : Number(rows[0].last);
    const duration = Number(rows[0].duration) || 60;
    const random = rng(v.id);
    const short = Boolean(v.short);
    const published = publishedAt(v);
    const perDay = Math.max(2, Math.min(70, Math.round(Math.log10(v.views + 10) ** 2.2)));
    const keep = (x: number) => (short ? 0.95 - 0.25 * x : Math.max(0.18, 0.78 * Math.exp(-1.6 * x) + 0.12 - 0.1 * x));
    const statements: { sql: string; args: (string | number | null)[] }[] = [];
    let total = 0;
    for (let d = 59; d >= 0; d--) {
      const dayStart = Math.floor((now - d * DAY) / DAY) * DAY;
      if (dayStart + DAY < published || (last != null && dayStart <= last)) continue;
      const age = Math.max(0, (dayStart - published) / DAY);
      const boost = age < 7 ? 3 - age * 0.3 : 1;
      const weekly = 1 + 0.25 * Math.sin((dayStart / DAY) * ((2 * Math.PI) / 7));
      const count = Math.round(perDay * boost * weekly * (0.7 + random() * 0.6));
      const sources = short ? SOURCES_SHORT : SOURCES_LONG;
      for (let i = 0; i < count; i++) {
        let pick = random();
        const source = sources.find(([, w]) => (pick -= w) < 0)?.[0] ?? "direct";
        const watched = Math.min(1, keep(random()) * (0.6 + random() * 0.8));
        const at = dayStart + Math.floor(random() * Math.min(DAY, now - dayStart));
        statements.push({
          sql: "insert into video_views (id, video_id, user_id, viewer, source, watch_seconds, created_at) values (?, ?, null, 'seed', ?, ?, ?)",
          args: [newId(), v.id, source, Math.round(duration * watched * 10) / 10, at],
        });
        total++;
      }
    }
    for (let i = 0; i < statements.length; i += 500) await batch(statements.slice(i, i + 500));
    made += total;
    total = Number((await run("select count(*) n from video_views where video_id = ? and viewer = 'seed'", [v.id])).rows[0].n);
    if (!total) continue;
    const shape = rng(`replay${v.id}`);
    const bumps = short ? [] : Array.from({ length: 1 + Math.floor(shape() * 3) }, () => ({ at: 0.08 + shape() * 0.84, size: 0.2 + shape() * 0.4, width: 0.012 + shape() * 0.02 }));
    const replay = (x: number) => 1 + bumps.reduce((s, p) => s + p.size * Math.exp(-(((x - p.at) / p.width) ** 2) / 2), 0);
    const buckets = Array.from({ length: 100 }, (_, b) => ({
      sql: "insert into retention (video_id, bucket, count) values (?, ?, ?) on conflict (video_id, bucket) do update set count = excluded.count",
      args: [v.id, b, Math.round(total * keep(b / 100) * replay(b / 100) * (0.97 + random() * 0.06) * (b === 0 ? 1 / keep(0) : 1))] as (string | number)[],
    }));
    await batch(buckets);
  }
  const people = await run("select s.user_id, s.channel_id from subscriptions s join users u on u.id = s.user_id where u.email != 'tot@example.com' and s.created_at > ?", [Date.now() - 86_400_000]);
  for (const r of people.rows) {
    const random = rng(`${r.user_id}${r.channel_id}`);
    await run("update subscriptions set created_at = ? where user_id = ? and channel_id = ?", [Date.now() - Math.floor(random() * 90 * 86_400_000), r.user_id, r.channel_id]);
  }
  await run(
    `update video_views set list_id = (select pi.playlist_id from playlist_items pi join playlists p on p.id = pi.playlist_id
       where pi.video_id = video_views.video_id and p.visibility = 'public' order by pi.playlist_id limit 1)
     where viewer = 'seed' and source = 'playlist' and list_id is null`,
  );
  console.log(`analytics: ${made} seeded views`);
}

async function seedHypes() {
  const DAY = 86_400_000;
  const now = Date.now();
  const { rows: videos } = await run(
    `select v.id, v.published_at, c.subscriber_count, c.user_id owner from videos v join channels c on c.id = v.channel_id
     where v.visibility = 'public' and v.status = 'ready' and v.is_short = 0 and v.made_for_kids = 0 and v.age_restricted = 0 and v.live is null
       and c.partner = 'partner' and c.subscriber_count between 500 and 500000 and c.hype_off = 0 and v.published_at > ?
       and not exists (select 1 from hypes h where h.video_id = v.id)
     order by v.published_at`,
    [now - HYPE_DAYS * DAY],
  );
  if (!videos.length) return;
  const { rows: people } = await run("select id from users where email like '%@example.com' and email != 'tot@example.com' order by email");
  const used = new Map((await run("select user_id, count(*) n from hypes where created_at > ? group by user_id", [now - HYPE_DAYS * DAY])).rows.map((r) => [r.user_id as string, Number(r.n)]));
  let made = 0;
  for (const v of videos) {
    const random = rng(`hype${v.id}`);
    const published = Number(v.published_at);
    const points = hypePoints(Number(v.subscriber_count));
    const statements: { sql: string; args: (string | number)[] }[] = [];
    for (const p of people) {
      const id = p.id as string;
      if (id === v.owner || random() < 0.45) continue;
      const n = Math.min(1 + Math.floor(random() * 2), FREE_HYPES - (used.get(id) ?? 0));
      for (let i = 0; i < n; i++)
        statements.push({ sql: "insert into hypes (id, user_id, video_id, points, created_at) values (?, ?, ?, ?, ?)", args: [newId(), id, v.id as string, points, published + Math.floor(random() * (now - published))] });
      if (n > 0) used.set(id, (used.get(id) ?? 0) + n);
    }
    if (statements.length) await batch(statements);
    made += statements.length;
  }
  console.log(`hypes: ${made}`);
}

const TEE_COLORS = ["#1f2937", "#f5f5f0", "#7f1d1d", "#1e3a5f", "#3f4f3a", "#4b3f72", "#9a5b2e", "#2b2b2b"];

async function seedShopping() {
  const { rows: stores } = await run("select id, user_id, handle, name, avatar_id from channels where partner = 'partner' and avatar_id is not null order by created_at");
  let made = 0;
  for (const [i, c] of stores.entries()) {
    const { rows: top } = await run(
      "select id, title from videos where channel_id = ? and is_short = 0 and status = 'ready' and visibility = 'public' order by views desc limit 3",
      [c.id],
    );
    if (top.length < 2) continue;
    const thumb = (id: unknown) => readFile(path.join(videoDir(id as string), "thumbs", "auto2.jpg"));
    const logo = await mediaFile(c.avatar_id as string);
    if (!logo) continue;
    const short = String(top[0].title).split(/[:|(]/)[0].trim();
    const items = [
      { key: "poster", title: `${short} Poster`, price: 2400, text: `Matte poster print of a frame from "${top[0].title}". 18 × 24 in, ships rolled.`, art: () => thumb(top[0].id).then(poster), videos: [top[0].id] },
      { key: "tee", title: `${c.name} Tee`, price: 2800, text: `Soft cotton tee with art from "${top[1].title}" on the front.`, art: () => thumb(top[1].id).then((f) => tee(f, TEE_COLORS[i % TEE_COLORS.length])), videos: [top[0].id, top[1].id] },
      { key: "sticker", title: `${c.name} Logo Sticker`, price: 400, text: `3 in die-cut vinyl sticker of the ${c.name} logo. Waterproof.`, art: () => readFile(logo.file).then(sticker), videos: top.map((v) => v.id) },
    ];
    for (const [position, item] of items.entries()) {
      const id = `${c.handle}-${item.key}`;
      const { rows: have } = await run("select id from products where id = ?", [id]);
      if (!have.length) {
        const image = await saveImage(await item.art(), c.user_id as string, { width: 800, height: 800 }, "seed/products");
        await run("insert into products (id, channel_id, title, description, price_cents, currency, image_id, created_at) values (?, ?, ?, ?, ?, 'USD', ?, ?)", [
          id, c.id, item.title, item.text, item.price, image.id, Date.now() - (i * 3 + position) * 86_400_000,
        ]);
        made++;
      }
      for (const v of item.videos) await run("insert or ignore into video_products (video_id, product_id, position) values (?, ?, ?)", [v, id, position]);
    }
  }
  console.log(`shopping: ${made} new products`);
}

async function seedAudioTrack(t: { id: string; kind: "music" | "sfx"; title: string; artist: string | null; genre: string | null; mood: string | null; category: string | null; attribution: string | null; source: string; url: string; added: string }) {
  const out = audioFile(t.id);
  if (!(await exists(out))) {
    const src = await download(t.url, path.join(SOURCES, "audio", slug(decodeURIComponent(path.basename(new URL(t.url).pathname)))));
    await mkdir(path.dirname(out), { recursive: true });
    const trim = t.kind === "sfx" ? ["-t", "45", "-af", "afade=t=out:st=43:d=2"] : [];
    await exec("ffmpeg", ["-v", "error", "-y", "-i", src, ...trim, "-vn", "-c:a", "libmp3lame", "-b:a", "128k", "-ar", "44100", `${out}.part.mp3`]);
    await rename(`${out}.part.mp3`, out);
  }
  const { stdout } = await exec("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", out]);
  const duration = Number(stdout.trim());
  await run(
    `insert into audio_tracks (id, kind, title, artist, genre, mood, category, duration, attribution, source, added_at)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     on conflict (id) do update set title = excluded.title, artist = excluded.artist, genre = excluded.genre, mood = excluded.mood,
       category = excluded.category, duration = excluded.duration, attribution = excluded.attribution, source = excluded.source`,
    [t.id, t.kind, t.title, t.artist, t.genre, t.mood, t.category, duration, t.attribution, t.source, Date.parse(t.added)],
  );
}

async function seedAudio() {
  const jobs = [
    ...TRACKS.map((t) => ({
      id: t.id,
      kind: "music" as const,
      title: t.title,
      artist: t.artist,
      genre: t.genre,
      mood: t.mood,
      category: null,
      attribution: `${t.title} by ${t.artist} is licensed under a Creative Commons Attribution 4.0 license. https://creativecommons.org/licenses/by/4.0/\nSource: https://archive.org/details/${t.archive}\nArtist: https://incompetech.com/`,
      source: `https://archive.org/details/${t.archive}`,
      url: `https://archive.org/download/${t.archive}/${encodeURIComponent(t.file)}`,
      added: t.added,
    })),
    ...EFFECTS.map((e) => ({ id: e.id, kind: "sfx" as const, title: e.title, artist: null, genre: null, mood: null, category: e.category, attribution: null, source: e.url, url: e.url, added: e.added })),
  ];
  let failed = 0;
  await Promise.all(
    jobs.map((j) =>
      seedAudioTrack(j).catch((e: Error) => {
        failed++;
        console.log(`  skipped audio ${j.id}: ${e.message}`);
      }),
    ),
  );
  console.log(`audio library: ${jobs.length - failed} tracks`);
}

async function main() {
  const fresh = VIDEOS.filter((v) => v.fresh != null).map((v) => v.id);
  for (const r of (await run(`select id, published_at from videos where id in (${placeholders(fresh.length)})`, fresh)).rows) freshDates.set(r.id as string, Number(r.published_at));
  const hash = await hashPassword(PASSWORD);
  const channelIds = new Map<string, string>();
  for (const c of CHANNELS) {
    const created = Date.parse(c.created);
    const userId = await ensureUser(c.email, c.first, c.last, created, hash);
    await ensureChannel({
      id: c.id, userId, handle: c.handle, name: c.name, description: c.description, verified: Boolean(c.verified),
      subscribers: c.subscribers, created, country: c.country ?? null, links: JSON.stringify(c.links ?? []),
    });
    channelIds.set(c.handle, c.id);
  }
  const people: string[] = [];
  for (const [i, p] of PEOPLE.entries()) {
    const created = Date.parse("2016-01-01") + i * 97 * 86_400_000;
    const userId = await ensureUser(`${p.handle}@example.com`, p.first, p.last, created, hash);
    const { rows } = await run("select id from channels where user_id = ?", [userId]);
    const id = (rows[0]?.id as string) ?? channelId();
    await ensureChannel({
      id, userId, handle: p.handle, name: `${p.first} ${p.last}`, description: "", verified: false,
      subscribers: (i * 7) % 23, created, country: null, links: "[]",
    });
    people.push(userId);
  }
  console.log(`users + channels: ${CHANNELS.length} creators, ${PEOPLE.length} people`);

  for (const v of VIDEOS) fetchSource(v.source).catch(() => {});
  const order = [...VIDEOS].sort((a, b) => Number("archive" in a.source) - Number("archive" in b.source));
  const skipped: string[] = [];
  for (const v of order) {
    await seedVideo(v, channelIds).catch((e: Error) => {
      skipped.push(v.id);
      console.log(`  skipped ${v.id} "${v.title}": ${e.message}`);
    });
  }
  const seeded = new Set((await run("select id from videos where status = 'ready'")).rows.map((r) => r.id as string));
  await channelArt();

  const riley = (await run("select id from users where email = 'tot@example.com'")).rows[0].id as string;
  const subs: [string, string, string][] = [
    [riley, channelIds.get("orbitdaily")!, "all"],
    [riley, channelIds.get("openmovienight")!, "personalized"],
    [riley, channelIds.get("deepfield")!, "all"],
    [riley, channelIds.get("aboveearth")!, "personalized"],
    ...people.map((u, i): [string, string, string] => [u, [...channelIds.values()][1 + (i % 2)], i % 3 ? "personalized" : "all"]),
    ...people.map((u, i): [string, string, string] => [u, [...channelIds.values()][3 + (i % 4)], "personalized"]),
    ...people.slice(0, 6).map((u): [string, string, string] => [u, channelIds.get("rileycarter")!, "personalized"]),
  ];
  for (const [userId, channel, notify] of subs) {
    await run("insert or ignore into subscriptions (user_id, channel_id, notify, created_at) values (?, ?, ?, ?)", [userId, channel, notify, Date.now()]);
  }
  console.log(`videos: ${VIDEOS.length}, subscriptions: ${subs.length}`);

  let sent = 0;
  for (const v of VIDEOS.filter((v) => seeded.has(v.id) && Date.now() - publishedAt(v) < 60 * 86_400_000)) {
    const channel = channelIds.get(v.channel)!;
    const { rows: subscribers } = await run(
      `select s.user_id from subscriptions s join channels c on c.id = s.channel_id
       where s.channel_id = ? and s.notify != 'none' and s.user_id != c.user_id
         and not exists (select 1 from notifications n where n.user_id = s.user_id and n.type = 'upload' and n.video_id = ?)`,
      [channel, v.id],
    );
    for (const s of subscribers) {
      await run("insert into notifications (id, user_id, type, actor_channel_id, video_id, created_at) values (?, ?, 'upload', ?, ?, ?)", [
        newId(), s.user_id, channel, v.id, publishedAt(v),
      ]);
      sent++;
    }
  }
  console.log(`upload notifications: ${sent}`);

  for (const [i, pl] of PLAYLISTS.entries()) {
    const owner = (await run("select user_id from channels where id = ?", [channelIds.get(pl.channel)!])).rows[0].user_id as string;
    const at = Date.parse("2025-01-15") + i * 41 * 86_400_000;
    await run(
      `insert into playlists (id, user_id, title, description, visibility, kind, format, created_at, updated_at) values (?, ?, ?, ?, 'public', 'custom', ?, ?, ?)
       on conflict (id) do update set title = excluded.title, description = excluded.description, format = excluded.format`,
      [pl.id, owner, pl.title, pl.description, pl.format ?? null, at, at],
    );
    for (const [position, videoId] of pl.videos.entries()) {
      if (!seeded.has(videoId)) continue;
      await run("insert or ignore into playlist_items (playlist_id, video_id, position, added_at) values (?, ?, ?, ?)", [pl.id, videoId, position + 1, at + position * 60_000]);
    }
  }
  console.log(`playlists: ${PLAYLISTS.length}`);

  const voters = (await run("select u.id from users u where u.email != 'tot@example.com'")).rows.map((r) => r.id as string);
  for (const p of POSTS) {
    const { rows } = await run("select 1 from posts where id = ?", [p.id]);
    if (rows.length) continue;
    const channel = channelIds.get(p.channel)!;
    const owner = (await run("select user_id from channels where id = ?", [channel])).rows[0].user_id as string;
    let imageId: string | null = null;
    if (p.image) {
      const source = VIDEOS.find((v) => v.id === p.image!.video)!;
      const { video: file } = await fetchSource(source.source);
      imageId = (await saveImage(await grabFrame(file, p.image.at), owner, { width: 1280, height: 1280 }, "seed/posts")).id;
    }
    const at = Date.now() - p.daysAgo * 86_400_000 - Math.floor(Math.random() * 6 * 3_600_000);
    await run("insert into posts (id, channel_id, text, image_id, video_id, poll, likes, comment_count, created_at) values (?, ?, ?, ?, ?, ?, ?, 0, ?)", [
      p.id, channel, p.text, imageId, p.video ?? null, p.poll ? JSON.stringify({ options: p.poll, base: p.poll.map((_, i) => Math.round((p.likes * 2.4) / (i + 1.3))) }) : null, p.likes, at,
    ]);
    if (p.poll) {
      const random = rng(p.id);
      for (const voter of voters) {
        if (random() < 0.3) continue;
        const option = Math.min(p.poll.length - 1, Math.floor(random() ** 1.6 * p.poll.length));
        await run("insert or ignore into poll_votes (post_id, user_id, option, created_at) values (?, ?, ?, ?)", [p.id, voter, option, at + 3_600_000]);
      }
    }
  }
  console.log(`posts: ${POSTS.length}`);
  await seedAnalytics(seeded);
  await seedHypes();
  await seedAudio();
  await seedShopping();
  await seedEndScreens();
  await seedChannelHomes();
  await seedWatermarks();
  await seedMemberships();
  await seedSearches();
  await seedPodcasts();
  await seedAutoCaptions();
  await seedPromotions();
  if (skipped.length) console.log(`skipped ${skipped.length} videos, run the seed again later to add them`);
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
