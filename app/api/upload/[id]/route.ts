import { createWriteStream } from "node:fs";
import { mkdir, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as WebStream } from "node:stream/web";
import { run } from "@/lib/db";
import { viewer } from "@/lib/session";
import { ownedVideo, publishIfReady, startScheduler } from "@/lib/studio";
import { enqueue, videoDir } from "@/lib/transcode";
import { thumbnailUrl } from "@/lib/videos";

const MAX = 4 * 1024 * 1024 * 1024;

export async function PUT(req: Request, ctx: RouteContext<"/api/upload/[id]">) {
  const { id } = await ctx.params;
  const me = await viewer();
  const video = me && (await ownedVideo(id, me.id));
  if (!video) return Response.json({ error: "Not found" }, { status: 404 });
  if (video.status !== "uploading") return Response.json({ error: "Already uploaded" }, { status: 409 });
  if (!req.body) return Response.json({ error: "No file" }, { status: 400 });
  if (Number(req.headers.get("content-length") ?? 0) > MAX) return Response.json({ error: "Videos can be up to 4 GB" }, { status: 413 });
  const dir = videoDir(id);
  await mkdir(dir, { recursive: true });
  let bytes = 0;
  const limit = new Transform({
    transform(chunk: Buffer, _enc, done) {
      bytes += chunk.length;
      done(bytes > MAX ? new Error("Videos can be up to 4 GB") : null, chunk);
    },
  });
  try {
    await pipeline(Readable.fromWeb(req.body as WebStream), limit, createWriteStream(path.join(dir, "source")));
  } catch (e) {
    await rm(path.join(dir, "source"), { force: true });
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
  await run("update videos set status = 'processing', progress = 0, updated_at = ? where id = ?", [Date.now(), id]);
  startScheduler();
  enqueue(id, publishIfReady);
  return Response.json({ ok: true, bytes });
}

export async function GET(_req: Request, ctx: RouteContext<"/api/upload/[id]">) {
  const { id } = await ctx.params;
  const me = await viewer();
  const video = me && (await ownedVideo(id, me.id));
  if (!video) return Response.json({ error: "Not found" }, { status: 404 });
  const thumbs = await readdir(path.join(videoDir(id), "thumbs")).catch(() => [] as string[]);
  return Response.json({
    status: video.status,
    progress: Number(video.progress),
    error: video.error,
    duration: Number(video.duration),
    isShort: Boolean(video.is_short),
    thumbnails: ["auto1", "auto2", "auto3"].filter((t) => thumbs.includes(`${t}.jpg`)).map((t) => ({ key: t, url: `/api/upload/${id}/thumb/${t}?v=${video.updated_at}` })),
    thumb: video.thumb,
    preview: thumbnailUrl(id, video.updated_at),
  });
}
