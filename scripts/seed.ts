import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { access, mkdir, rename, stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as WebStream } from "node:stream/web";
import { promisify } from "node:util";
import { channelId, newId } from "../lib/ids";
import { run } from "../lib/db";
import { saveImage, UPLOADS } from "../lib/media";
import { hashPassword } from "../lib/password";
import { grabFrame, probe, processVideo, videoDir } from "../lib/transcode";
import { indexVideo } from "../lib/videos";
import { CHANNELS, PASSWORD, PEOPLE, VIDEOS, type SeedVideo, type Source } from "./seed/catalog";

const exec = promisify(execFile);
const SOURCES = path.join(UPLOADS, "seed");
const exists = (file: string) => access(file).then(() => true, () => false);
const slug = (s: string) => s.replace(/[^\w-]+/g, "_").slice(0, 90);

let active = 0;
const waiting: (() => void)[] = [];
async function limited<T>(job: () => Promise<T>) {
  if (active >= 3) await new Promise<void>((resolve) => waiting.push(resolve));
  active++;
  try {
    return await job();
  } finally {
    active--;
    waiting.shift()?.();
  }
}

async function download(url: string, file: string) {
  if (await exists(file)) return file;
  await mkdir(path.dirname(file), { recursive: true });
  return limited(async () => {
    for (let attempt = 1; ; attempt++) {
      try {
        const res = await fetch(url);
        if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
        await pipeline(Readable.fromWeb(res.body as WebStream), createWriteStream(`${file}.part`));
        await rename(`${file}.part`, file);
        console.log(`  downloaded ${path.basename(file)}`);
        return file;
      } catch (e) {
        if (attempt >= 3) throw new Error(`Download failed: ${url} (${(e as Error).message})`);
      }
    }
  });
}

async function nasaAssets(id: string) {
  const res = await fetch(`https://images-api.nasa.gov/asset/${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error(`NASA asset list failed for ${id}: HTTP ${res.status}`);
  const json = (await res.json()) as { collection: { items: { href: string }[] } };
  return json.collection.items.map((i) => new URL(i.href.replace(/^http:/, "https:")).href);
}

const sources = new Map<string, Promise<{ video: string; srt: string | null }>>();

function fetchSource(source: Source) {
  const key = "nasa" in source ? `${source.nasa}~${source.size}` : `${source.archive}/${source.file}`;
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
    `insert into channels (id, user_id, handle, name, description, links, country, verified, subscriber_count, created_at)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     on conflict (id) do update set name = excluded.name, description = excluded.description, links = excluded.links,
       country = excluded.country, verified = excluded.verified, subscriber_count = excluded.subscriber_count`,
    [c.id, c.userId, c.handle, c.name, c.description, c.links, c.country, c.verified ? 1 : 0, c.subscribers, c.created],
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
      v.views, v.likes, v.dislikes, Date.parse(v.published), Date.parse(v.published), now, path.basename(src),
    ],
  );
  const { rows } = await run("select status from videos where id = ?", [v.id]);
  if (rows[0]?.status !== "ready") {
    const started = Date.now();
    await processVideo(v.id, src);
    console.log(`  processed ${v.id} "${v.title}" in ${Math.round((Date.now() - started) / 1000)} s`);
  }
  await run("update videos set thumb = ? where id = ?", [`auto${v.thumb ?? 2}`, v.id]);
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

async function channelArt() {
  for (const c of CHANNELS) {
    const { rows } = await run("select user_id, avatar_id, banner_id from channels where id = ?", [c.id]);
    const r = rows[0];
    for (const [kind, spec, size] of [
      ["avatar", c.avatar, { width: 800, height: 800, cover: true }],
      ["banner", c.banner, { width: 2560, height: 1440, cover: true }],
    ] as const) {
      if (!spec || r[`${kind}_id`]) continue;
      const video = VIDEOS.find((v) => v.id === spec.video)!;
      const { video: file } = await fetchSource(video.source);
      const image = await saveImage(await grabFrame(file, spec.at), r.user_id as string, size, "seed/art");
      await run(`update channels set ${kind}_id = ? where id = ?`, [image.id, c.id]);
    }
  }
}

async function main() {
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
  for (const v of VIDEOS) await seedVideo(v, channelIds);
  await channelArt();

  const riley = (await run("select id from users where email = 'tot@example.com'")).rows[0].id as string;
  const subs: [string, string, string][] = [
    [riley, channelIds.get("orbitdaily")!, "all"],
    [riley, channelIds.get("openmovienight")!, "personalized"],
    ...people.map((u, i): [string, string, string] => [u, [...channelIds.values()][1 + (i % 2)], i % 3 ? "personalized" : "all"]),
    ...people.slice(0, 6).map((u): [string, string, string] => [u, channelIds.get("rileycarter")!, "personalized"]),
  ];
  for (const [userId, channel, notify] of subs) {
    await run("insert or ignore into subscriptions (user_id, channel_id, notify, created_at) values (?, ?, ?, ?)", [userId, channel, notify, Date.now()]);
  }
  console.log(`videos: ${VIDEOS.length}, subscriptions: ${subs.length}`);

  let sent = 0;
  for (const v of VIDEOS.filter((v) => Date.now() - Date.parse(v.published) < 60 * 86_400_000)) {
    const channel = channelIds.get(v.channel)!;
    const { rows: subscribers } = await run(
      `select s.user_id from subscriptions s join channels c on c.id = s.channel_id
       where s.channel_id = ? and s.notify != 'none' and s.user_id != c.user_id
         and not exists (select 1 from notifications n where n.user_id = s.user_id and n.type = 'upload' and n.video_id = ?)`,
      [channel, v.id],
    );
    for (const s of subscribers) {
      await run("insert into notifications (id, user_id, type, actor_channel_id, video_id, created_at) values (?, ?, 'upload', ?, ?, ?)", [
        newId(), s.user_id, channel, v.id, Date.parse(v.published),
      ]);
      sent++;
    }
  }
  console.log(`upload notifications: ${sent}`);
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
