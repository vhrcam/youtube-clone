import { spawn } from "node:child_process";
import path from "node:path";
import { Readable } from "node:stream";
import { studioVideo } from "@/lib/studio";
import { FFMPEG, videoDir } from "@/lib/transcode";

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("v") ?? "";
  const video = await studioVideo(id);
  if (!video || video.status !== "ready") return new Response("Not found", { status: 404 });
  const qualities = (JSON.parse(video.qualities as string) as number[]).sort((a, b) => b - a);
  const quality = qualities.find((q) => q <= 720) ?? qualities.at(-1);
  const child = spawn(
    FFMPEG,
    ["-v", "error", "-i", path.join(videoDir(id), "hls", `${quality}p`, "index.m3u8"), "-c", "copy", "-movflags", "frag_keyframe+empty_moov+default_base_moof", "-f", "mp4", "pipe:1"],
    { stdio: ["ignore", "pipe", "ignore"] },
  );
  req.signal.addEventListener("abort", () => child.kill());
  const name = `${String(video.title).replace(/[\\/:*?"<>|]+/g, " ").trim() || id}.mp4`;
  return new Response(Readable.toWeb(child.stdout) as ReadableStream, {
    headers: { "content-type": "video/mp4", "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(name)}`, "cache-control": "private, no-store" },
  });
}
