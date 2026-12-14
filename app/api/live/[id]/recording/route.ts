import { createWriteStream } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as WebStream } from "node:stream/web";
import { run } from "@/lib/db";
import { publish } from "@/lib/live";
import { liveVideo } from "@/lib/livestream";
import { videoDir } from "@/lib/media";
import { viewer } from "@/lib/session";
import { enqueue } from "@/lib/transcode";

export async function PUT(req: Request, ctx: RouteContext<"/api/live/[id]/recording">) {
  const { id } = await ctx.params;
  const me = await viewer();
  const video = await liveVideo(id);
  if (!me || !video || video.user_id !== me.id) return Response.json({ error: "Not found" }, { status: 404 });
  if (video.live !== "ended" || !req.body) return Response.json({ error: "End the stream first" }, { status: 409 });
  await mkdir(videoDir(id), { recursive: true });
  await pipeline(Readable.fromWeb(req.body as WebStream), createWriteStream(path.join(videoDir(id), "source")));
  await run("update videos set status = 'processing', progress = 0, updated_at = ? where id = ?", [Date.now(), id]);
  enqueue(id, async () => publish(`live:${id}`, "replay", { id }));
  return Response.json({ ok: true });
}
