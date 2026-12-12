import { readFile } from "node:fs/promises";
import path from "node:path";
import { videoDir } from "@/lib/transcode";
import { streamAccess } from "@/lib/videos";

const SMALL = new Set(["mqdefault.jpg", "default.jpg"]);
const LARGE = new Set(["hq720.jpg", "maxresdefault.jpg", "sddefault.jpg", "hqdefault.jpg"]);

export async function GET(_req: Request, ctx: RouteContext<"/vi/[id]/[file]">) {
  const { id, file } = await ctx.params;
  if (!/^[\w-]{11}$/.test(id) || (!SMALL.has(file) && !LARGE.has(file))) return new Response("Not found", { status: 404 });
  const access = await streamAccess(id);
  if (!access) return new Response("Not found", { status: 404 });
  const name = `${access.thumb}${SMALL.has(file) ? "_mq" : ""}.jpg`;
  const body = await readFile(path.join(videoDir(id), "thumbs", name)).catch(() => null);
  if (!body) return new Response("Not found", { status: 404 });
  return new Response(body, {
    headers: {
      "Content-Type": "image/jpeg",
      "Content-Length": String(body.length),
      "Cache-Control": `${access.private ? "private" : "public"}, max-age=31536000, immutable`,
    },
  });
}
