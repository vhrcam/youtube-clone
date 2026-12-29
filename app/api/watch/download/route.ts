import { readFile, stat } from "node:fs/promises";
import { premiereState } from "@/components/video/premiere";
import { videoDir } from "@/lib/media";
import path from "@/lib/path";
import { viewer } from "@/lib/session";
import { downloadQuality } from "@/lib/settings";
import { getVideo } from "@/lib/videos";

const QUALITIES = [1080, 720, 360, 144];

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("v") ?? "";
  const me = await viewer();
  if (!me?.premium) return Response.json({ error: "premium" }, { status: 403 });
  const video = /^[\w-]{11}$/.test(id) ? await getVideo(id, me.id) : null;
  if (!video || video.status !== "ready" || video.locked || video.live === "live" || premiereState(video, Date.now())) {
    return Response.json({ error: "unavailable" }, { status: 404 });
  }
  if (me.premiumPlan === "lite" && video.category === "Music") return Response.json({ error: "premium" }, { status: 403 });
  const dir = path.join(videoDir(id), "hls");
  const master = (await readFile(path.join(dir, "master.m3u8"), "utf8").catch(() => "")).split("\n").map((l) => l.trim());
  const rungs = [];
  for (let i = 0; i < master.length; i++) {
    if (!master[i].startsWith("#EXT-X-STREAM-INF:")) continue;
    const uri = master.slice(i + 1).find((l) => l && !l.startsWith("#"));
    const quality = Number(/(\d+)p\//.exec(uri ?? "")?.[1]);
    if (!uri || !QUALITIES.includes(quality)) continue;
    const playlist = await readFile(path.join(dir, uri), "utf8").catch(() => null);
    if (!playlist) continue;
    const map = /#EXT-X-MAP:URI="([^"]+)"/.exec(playlist)?.[1];
    const files = [...(map ? [map] : []), ...playlist.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))];
    const sizes = await Promise.all(files.map((f) => stat(path.join(dir, path.dirname(uri), f)).then((s) => s.size, () => 0)));
    rungs.push({ quality, inf: master[i].slice("#EXT-X-STREAM-INF:".length), url: `/stream/${id}/${uri}`, playlist, files, bytes: sizes.reduce((a, b) => a + b, 0) });
  }
  if (!rungs.length) return Response.json({ error: "unavailable" }, { status: 404 });
  rungs.sort((a, b) => b.quality - a.quality);
  return Response.json({ setting: await downloadQuality(me.id), rungs, captions: video.captions });
}
