import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { mediaFile } from "@/lib/media";

const CHUNK = 4 * 1024 * 1024;

export async function GET(req: Request, ctx: RouteContext<"/media/[id]">) {
  const { id } = await ctx.params;
  const media = /^[0-9a-f-]{36}$/.test(id) ? await mediaFile(id) : null;
  const info = media && (await stat(media.file).catch(() => null));
  if (!media || !info) return new Response("Not found", { status: 404 });
  const headers = { "Content-Type": media.mime, "Cache-Control": "public, max-age=31536000, immutable", "Accept-Ranges": "bytes" };
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (!range || (!range[1] && !range[2])) {
    const body = Readable.toWeb(createReadStream(media.file)) as ReadableStream;
    return new Response(body, { headers: { ...headers, "Content-Length": String(info.size) } });
  }
  const start = range[1] ? Number(range[1]) : Math.max(0, info.size - Number(range[2]));
  const wanted = range[1] && range[2] ? Number(range[2]) : range[1] ? start + CHUNK - 1 : info.size - 1;
  const end = Math.min(wanted, info.size - 1);
  if (start > end || start >= info.size) {
    return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${info.size}` } });
  }
  const body = Readable.toWeb(createReadStream(media.file, { start, end })) as ReadableStream;
  return new Response(body, {
    status: 206,
    headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${info.size}`, "Content-Length": String(end - start + 1) },
  });
}
