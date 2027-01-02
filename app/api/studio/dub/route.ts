import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as WebStream } from "node:stream/web";
import { addDub, dubPreview } from "@/lib/audioTracks";
import { locked } from "@/lib/features";
import { isLanguage } from "@/lib/languages";
import path from "@/lib/path";
import { studioVideo } from "@/lib/studio";

const MAX = 2 * 1024 * 1024 * 1024;
const TOO_BIG = "Audio files can be up to 2 GB";

const problem = (error: string, status = 400) => Response.json({ error }, { status });

function read(req: Request) {
  const params = new URL(req.url).searchParams;
  return [params.get("v") ?? "", params.get("lang") ?? ""];
}

async function* limited(body: AsyncIterable<Uint8Array>) {
  let bytes = 0;
  for await (const chunk of body) {
    bytes += chunk.length;
    if (bytes > MAX) throw new Error(TOO_BIG);
    yield chunk;
  }
}

export async function GET(req: Request) {
  const [id, lang] = read(req);
  const video = (await studioVideo(id, "view")) ?? (await studioVideo(id, "subtitles"));
  const list = video && isLanguage(lang) ? await dubPreview(id, lang) : null;
  if (!list) return new Response("Not found", { status: 404 });
  return new Response(list, { headers: { "Content-Type": "application/vnd.apple.mpegurl", "Cache-Control": "private, no-store" } });
}

export async function PUT(req: Request) {
  const [id, lang] = read(req);
  const video = await studioVideo(id);
  if (!video?.language || video.status !== "ready" || !isLanguage(lang) || lang === video.language) return problem("Not found", 404);
  const lock = await locked(video.channel_id as string, "languages");
  if (lock) return problem(lock.error, 403);
  if (!req.body) return problem("No file");
  if (Number(req.headers.get("content-length")) > MAX) return problem(TOO_BIG, 413);
  const file = path.join(tmpdir(), `dub-${randomUUID()}`);
  try {
    await pipeline(limited(Readable.fromWeb(req.body as WebStream)), createWriteStream(file));
    const error = await addDub(id, lang, file);
    return error ? problem(error) : Response.json({ ok: true });
  } catch (e) {
    console.error(`dub ${id} ${lang} failed:`, (e as Error).message);
    return problem((e as Error).message === TOO_BIG ? TOO_BIG : "Something went wrong. Try again.", 500);
  } finally {
    await rm(file, { force: true });
  }
}
