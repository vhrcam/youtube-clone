import { readFile } from "node:fs/promises";
import { dubbedMaster } from "@/lib/audioTracks";
import { liveFile } from "@/lib/livehls";
import { videoDir } from "@/lib/media";
import path from "@/lib/path";
import { streamAccess } from "@/lib/stream";

const FOLDERS = new Set(["sb", "captions", "tracks"]);

const TYPES: Record<string, string> = {
  ".m3u8": "application/vnd.apple.mpegurl",
  ".m4s": "video/iso.segment",
  ".mp4": "video/mp4",
  ".jpg": "image/jpeg",
  ".vtt": "text/vtt; charset=utf-8",
};

export async function GET(req: Request, ctx: RouteContext<"/stream/[id]/[...path]">) {
  const { id, path: parts } = await ctx.params;
  if (!/^[\w-]{11}$/.test(id) || parts.some((p) => !/^[\w.-]+$/.test(p) || p.startsWith("."))) {
    return new Response("Not found", { status: 404 });
  }
  const type = TYPES[path.extname(parts[parts.length - 1])];
  if (parts[0] === "live" && type) {
    const live = await liveFile(id, parts.slice(1), new URL(req.url).searchParams.has("preview"));
    if (!live) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
    const cache = type.startsWith("application") ? "no-store" : `${live.private ? "private" : "public"}, max-age=31536000, immutable`;
    return new Response(live.body, { headers: { "Content-Type": type, "Cache-Control": cache } });
  }
  const access = type && (await streamAccess(id, true));
  if (!access) return new Response("Not found", { status: 404 });
  const rel = FOLDERS.has(parts[0]) ? parts : ["hls", ...parts];
  const dubbed = parts.join("/") === "master.m3u8" ? await dubbedMaster(id) : null;
  const body = dubbed ? Buffer.from(dubbed) : await readFile(path.join(videoDir(id), ...rel)).catch(() => null);
  if (!body) return new Response("Not found", { status: 404 });
  const playlist = type.startsWith("application");
  return new Response(body, {
    headers: {
      "Content-Type": type,
      "Content-Length": String(body.length),
      "Cache-Control": `${access.private ? "private" : "public"}, ${playlist ? "max-age=60" : "max-age=31536000, immutable"}`,
    },
  });
}
