import "server-only";
import { execFile } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as WebStream } from "node:stream/web";
import { promisify } from "node:util";
import { run } from "./db";
import { newId } from "./ids";
import { mediaFile, saveImage, videoDir } from "./media";
import { notifySubscribers } from "./notifications";
import path from "./path";
import { createPlaylist } from "./playlists";
import { finishVideo, processVideo, runJob } from "./transcode";
import { createVideo, indexVideo } from "./videos";

const exec = promisify(execFile);
const UA = { "User-Agent": "youtube-clone-podcasts/1.0 (local development)" };
const HOUR = 3_600_000;

type Episode = { guid: string; title: string; description: string; published: number; audio: string };
type Feed = { title: string; description: string; image: string | null; episodes: Episode[] };

const decode = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();
const plain = (html: string) =>
  decode(html)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
const tag = (xml: string, name: string) => xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"))?.[1] ?? "";
const attr = (xml: string, name: string, key: string) => xml.match(new RegExp(`<${name}\\s[^>]*?${key}="([^"]+)"`, "i"))?.[1] ?? null;

export function parseFeed(xml: string): Feed {
  const head = xml.split(/<item[\s>]/i)[0];
  return {
    title: plain(tag(head, "title")).slice(0, 150),
    description: plain(tag(head, "description") || tag(head, "itunes:summary")).slice(0, 5000),
    image: decode(attr(head, "itunes:image", "href") ?? tag(tag(head, "image"), "url")) || null,
    episodes: (xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? []).flatMap((item) => {
      const audio = attr(item, "enclosure", "url");
      if (!audio) return [];
      return [
        {
          guid: decode(tag(item, "guid")) || decode(audio),
          title: plain(tag(item, "title")).slice(0, 100) || "Episode",
          description: plain(tag(item, "description") || tag(item, "itunes:summary") || tag(item, "content:encoded")).slice(0, 5000),
          published: Date.parse(decode(tag(item, "pubDate"))) || Date.now(),
          audio: decode(audio),
        },
      ];
    }),
  };
}

async function fetchFeed(url: string) {
  const res = await fetch(url, { headers: UA, redirect: "follow", signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`The feed returned HTTP ${res.status}`);
  return parseFeed(await res.text());
}

async function download(url: string, file: string) {
  const res = await fetch(url, { headers: UA, redirect: "follow" });
  if (!res.ok || !res.body) throw new Error(`Download failed with HTTP ${res.status}`);
  await pipeline(Readable.fromWeb(res.body as WebStream), createWriteStream(file));
}

async function still(art: Buffer | null) {
  const sharp = (await import("sharp")).default;
  if (!art) return sharp({ create: { width: 1280, height: 720, channels: 3, background: "#202020" } }).jpeg().toBuffer();
  const back = await sharp(art).resize(1280, 720, { fit: "cover" }).blur(30).modulate({ brightness: 0.45 }).toBuffer();
  const cover = await sharp(art).resize(560, 560, { fit: "cover" }).toBuffer();
  return sharp(back).composite([{ input: cover, gravity: "center" }]).jpeg({ quality: 90 }).toBuffer();
}

async function importEpisode(feedId: string, e: Episode) {
  const { rows } = await run("select channel_id from podcast_feeds where id = ?", [feedId]);
  if (!rows[0]) return;
  const id = await createVideo(rows[0].channel_id as string, `${e.title}.mp3`);
  await run("insert or ignore into podcast_episodes (feed_id, guid, video_id) values (?, ?, ?)", [feedId, e.guid, id]);
  await run("update videos set title = ?, description = ?, status = 'processing', updated_at = ? where id = ?", [e.title, e.description, Date.now(), id]);
  await renderEpisode(feedId, e, id);
}

export async function resumeEpisodes() {
  const { rows } = await run(
    "select e.feed_id, e.guid, e.video_id, f.url, f.playlist_id, v.status from podcast_episodes e join podcast_feeds f on f.id = e.feed_id join videos v on v.id = e.video_id where v.status = 'processing' or v.finishing = 1 order by v.created_at",
  );
  const feeds = new Map<string, Feed | null>();
  for (const r of rows) {
    const url = r.url as string;
    if (!feeds.has(url)) feeds.set(url, await fetchFeed(url).catch(() => null));
    const feed = feeds.get(url);
    const episode = feed?.episodes.find((e) => e.guid === r.guid);
    const id = r.video_id as string;
    if (r.status === "ready") runJob(`podcast:${id}`, () => (episode ? publishEpisode(r.playlist_id as string, episode, id) : Promise.resolve()).then(() => finishVideo(id)));
    else if (episode) await renderEpisode(r.feed_id as string, episode, id);
    else if (feed) await run("update videos set status = 'failed', error = 'This episode is no longer in your RSS feed.' where id = ?", [id]);
  }
}

async function publishEpisode(playlistId: string, e: Episode, id: string) {
  const { rows } = await run("update videos set visibility = 'public', published_at = ?, updated_at = ? where id = ? and status = 'ready' and published_at is null and blocked_by is null returning id", [
    Math.min(e.published, Date.now()),
    Date.now(),
    id,
  ]);
  if (!rows.length) return;
  await indexVideo(id);
  await run("insert or ignore into playlist_items (playlist_id, video_id, position, added_at) values (?, ?, ?, ?)", [playlistId, id, -Math.floor(e.published / 1000), Date.now()]);
  if (Date.now() - e.published < 2 * 24 * HOUR) await notifySubscribers(id);
}

async function renderEpisode(feedId: string, e: Episode, id: string) {
  const { rows } = await run("select playlist_id, image_id from podcast_feeds where id = ?", [feedId]);
  const feed = rows[0];
  if (!feed) return;
  runJob(`podcast:${id}`, async () => {
    const dir = videoDir(id);
    await mkdir(dir, { recursive: true });
    const audio = path.join(dir, "episode.audio");
    const frame = path.join(dir, "episode.jpg");
    const source = path.join(dir, "source");
    try {
      const art = feed.image_id ? await mediaFile(feed.image_id as string) : null;
      await writeFile(frame, await still(art ? await readFile(art.file) : null));
      await download(e.audio, audio);
      await exec("ffmpeg", [
        "-nostdin", "-loglevel", "error", "-y", "-loop", "1", "-framerate", "2", "-i", frame, "-i", audio,
        "-c:v", "libx264", "-preset", "veryfast", "-tune", "stillimage,zerolatency", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-shortest", "-f", "mp4", source,
      ]);
      await processVideo(id, source, undefined, () => publishEpisode(feed.playlist_id as string, e, id));
    } catch (err) {
      await run("update videos set status = 'failed', error = ?, updated_at = ? where id = ?", [String((err as Error).message).slice(0, 500), Date.now(), id]);
      throw err;
    } finally {
      await Promise.all([rm(audio, { force: true }), rm(frame, { force: true })]);
    }
  });
}

export async function syncFeed(feedId: string, limit = 3) {
  const { rows } = await run("select url, created_at from podcast_feeds where id = ?", [feedId]);
  if (!rows[0]) return 0;
  const feed = await fetchFeed(rows[0].url as string);
  await run("update podcast_feeds set checked_at = ? where id = ?", [Date.now(), feedId]);
  const { rows: known } = await run("select guid from podcast_episodes where feed_id = ?", [feedId]);
  const seen = new Set(known.map((r) => r.guid as string));
  const newest = Math.max(0, ...feed.episodes.filter((e) => seen.has(e.guid)).map((e) => e.published));
  const since = seen.size ? newest || Number(rows[0].created_at) : 0;
  const fresh = feed.episodes
    .filter((e) => !seen.has(e.guid) && e.published > since)
    .sort((a, b) => b.published - a.published)
    .slice(0, seen.size ? undefined : limit)
    .reverse();
  for (const e of fresh) await importEpisode(feedId, e);
  return fresh.length;
}

export async function submitFeed(channelId: string, userId: string, url: string) {
  const { rows: have } = await run("select id from podcast_feeds where channel_id = ? and url = ?", [channelId, url]);
  if (have.length) return { error: "You've already added this RSS feed" };
  const feed = await fetchFeed(url).catch((e: Error) => ({ error: e.message }));
  if ("error" in feed) return { error: `We couldn't read that RSS feed. ${feed.error}` };
  if (!feed.title || !feed.episodes.length) return { error: "That RSS feed doesn't have any audio episodes" };
  const playlist = await createPlaylist(userId, feed.title, "public", feed.description);
  await run("update playlists set format = 'podcast' where id = ?", [playlist]);
  let imageId: string | null = null;
  if (feed.image) {
    const res = await fetch(feed.image, { headers: UA, redirect: "follow" }).catch(() => null);
    if (res?.ok) imageId = (await saveImage(Buffer.from(await res.arrayBuffer()), userId, { width: 1400, height: 1400 }, "podcasts")).id;
  }
  const id = newId();
  await run("insert into podcast_feeds (id, channel_id, playlist_id, url, title, image_id, created_at) values (?, ?, ?, ?, ?, ?, ?)", [id, channelId, playlist, url, feed.title, imageId, Date.now()]);
  return { title: feed.title, episodes: await syncFeed(id) };
}

export async function syncFeeds() {
  const { rows } = await run("select id from podcast_feeds where checked_at is null or checked_at < ?", [Date.now() - HOUR]);
  for (const r of rows) await syncFeed(r.id as string).catch((e: Error) => console.error(`podcast feed ${r.id}:`, e.message));
}
