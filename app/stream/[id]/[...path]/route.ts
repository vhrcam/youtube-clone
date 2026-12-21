import { readFile } from "node:fs/promises";
import path from "node:path";
import { videoDir } from "@/lib/media";
import { streamAccess } from "@/lib/stream";

const TYPES: Record<string, string> = {
  ".m3u8": "application/vnd.apple.mpegurl",
  ".m4s": "video/iso.segment",
  ".mp4": "video/mp4",
  ".jpg": "image/jpeg",
  ".vtt": "text/vtt; charset=utf-8",
};

export async function GET(_req: Request, ctx: RouteContext<"/stream/[id]/[...path]">) {
  const { id, path: parts } = await ctx.params;
  if (!/^[\w-]{11}$/.test(id) || parts.some((p) => !/^[\w.-]+$/.test(p) || p.startsWith("."))) {
    return new Response("Not found", { status: 404 });
  }
  const type = TYPES[path.extname(parts[parts.length - 1])];
  const access = type && (await streamAccess(id, true));
  if (!access) return new Response("Not found", { status: 404 });
  const rel = parts[0] === "sb" || parts[0] === "captions" ? parts : ["hls", ...parts];
  const body = await readFile(path.join(videoDir(id), ...rel)).catch(() => null);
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
