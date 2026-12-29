import { readFile } from "node:fs/promises";
import { testThumb } from "@/lib/abTests";
import { videoDir } from "@/lib/media";
import path from "@/lib/path";
import { streamAccess } from "@/lib/stream";
import { translatedThumb } from "@/lib/translations";

const SMALL = new Set(["mqdefault.jpg", "default.jpg"]);
const LARGE = new Set(["hq720.jpg", "maxresdefault.jpg", "sddefault.jpg", "hqdefault.jpg"]);

export async function GET(req: Request, ctx: RouteContext<"/vi/[id]/[file]">) {
  const { id, file } = await ctx.params;
  if (!/^[\w-]{11}$/.test(id) || (!SMALL.has(file) && !LARGE.has(file))) return new Response("Not found", { status: 404 });
  const access = await streamAccess(id);
  if (!access) return new Response("Not found", { status: 404 });
  const params = new URL(req.url).searchParams;
  const thumb = (await testThumb(id, params.get("ab"))) ?? (await translatedThumb(id, params.get("lang"))) ?? access.thumb;
  const name = `${thumb}${SMALL.has(file) ? "_mq" : ""}.jpg`;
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
