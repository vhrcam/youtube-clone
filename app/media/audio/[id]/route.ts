import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { run } from "@/lib/db";
import { audioFile } from "@/lib/media";

export async function GET(req: Request, ctx: RouteContext<"/media/audio/[id]">) {
  const { id } = await ctx.params;
  const { rows } = /^[\w-]{1,64}$/.test(id) ? await run("select title from audio_tracks where id = ?", [id]) : { rows: [] };
  const file = audioFile(id);
  const info = rows[0] && (await stat(file).catch(() => null));
  if (!info) return new Response("Not found", { status: 404 });
  const headers: Record<string, string> = { "Content-Type": "audio/mpeg", "Cache-Control": "public, max-age=86400", "Accept-Ranges": "bytes" };
  if (new URL(req.url).searchParams.has("download")) {
    const name = `${String(rows[0].title).replace(/[^\w .'-]+/g, "")}.mp3`;
    headers["Content-Disposition"] = `attachment; filename="${name}"; filename*=UTF-8''${encodeURIComponent(name)}`;
  }
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (!range || (!range[1] && !range[2])) {
    const body = Readable.toWeb(createReadStream(file)) as ReadableStream;
    return new Response(body, { headers: { ...headers, "Content-Length": String(info.size) } });
  }
  const start = range[1] ? Number(range[1]) : Math.max(0, info.size - Number(range[2]));
  const end = Math.min(range[1] && range[2] ? Number(range[2]) : info.size - 1, info.size - 1);
  if (start > end) return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${info.size}` } });
  const body = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream;
  return new Response(body, {
    status: 206,
    headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${info.size}`, "Content-Length": String(end - start + 1) },
  });
}
