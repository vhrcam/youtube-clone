import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { Readable } from "node:stream";
import path from "@/lib/path";
import { studioVideo } from "@/lib/studio";
import { FFMPEG, videoDir } from "@/lib/transcode";

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("v") ?? "";
  const video = await studioVideo(id);
  const dir = path.join(videoDir(id), "hls");
  const master = video?.status === "ready" ? await readFile(path.join(dir, "master.m3u8"), "utf8").catch(() => "") : "";
  const files = [...master.matchAll(/RESOLUTION=(\d+)x(\d+).*\n(\S+)/g)].map(([, w, h, file]) => ({ file, size: Math.min(Number(w), Number(h)) })).sort((a, b) => b.size - a.size);
  const best = files.find((f) => f.size <= 720) ?? files.at(-1);
  if (!video || !best) return new Response("Not found", { status: 404 });
  const child = spawn(FFMPEG, ["-v", "error", "-i", path.join(dir, best.file), "-c", "copy", "-movflags", "frag_keyframe+empty_moov+default_base_moof", "-f", "mp4", "pipe:1"], { stdio: ["ignore", "pipe", "ignore"] });
  req.signal.addEventListener("abort", () => child.kill());
  const name = `${String(video.title).replace(/[\\/:*?"<>|]+/g, " ").trim() || id}.mp4`;
  return new Response(Readable.toWeb(child.stdout) as ReadableStream, {
    headers: { "content-type": "video/mp4", "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(name)}`, "cache-control": "private, no-store" },
  });
}
