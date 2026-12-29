import { readFile } from "node:fs/promises";
import path from "@/lib/path";
import { studioVideo } from "@/lib/studio";
import { videoDir } from "@/lib/media";

export async function GET(_req: Request, ctx: RouteContext<"/api/upload/[id]/thumb/[key]">) {
  const { id, key } = await ctx.params;
  if (!/^(auto[123]|custom|ab-[\w-]{24}-[012])$/.test(key)) return new Response("Not found", { status: 404 });
  if (!(await studioVideo(id, "view"))) return new Response("Not found", { status: 404 });
  const body = await readFile(path.join(videoDir(id), "thumbs", `${key}_mq.jpg`)).catch(() => null);
  if (!body) return new Response("Not found", { status: 404 });
  return new Response(body, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=3600" } });
}
