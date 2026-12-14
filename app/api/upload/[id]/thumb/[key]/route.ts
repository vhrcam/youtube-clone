import { readFile } from "node:fs/promises";
import path from "node:path";
import { viewer } from "@/lib/session";
import { ownedVideo } from "@/lib/studio";
import { videoDir } from "@/lib/transcode";

export async function GET(_req: Request, ctx: RouteContext<"/api/upload/[id]/thumb/[key]">) {
  const { id, key } = await ctx.params;
  if (!["auto1", "auto2", "auto3", "custom"].includes(key)) return new Response("Not found", { status: 404 });
  const me = await viewer();
  if (!me || !(await ownedVideo(id, me.id))) return new Response("Not found", { status: 404 });
  const body = await readFile(path.join(videoDir(id), "thumbs", `${key}_mq.jpg`)).catch(() => null);
  if (!body) return new Response("Not found", { status: 404 });
  return new Response(body, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=3600" } });
}
