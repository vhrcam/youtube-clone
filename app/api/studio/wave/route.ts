import { run } from "@/lib/db";
import { studioVideo } from "@/lib/studio";
import { trackWave, videoWave } from "@/lib/waves";

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const [id, track] = [params.get("id"), params.get("track")];
  const source = id ? await studioVideo(id, "view") : (await run("select id, duration from audio_tracks where id = ?", [track])).rows[0];
  if (!source) return new Response("Not found", { status: 404 });
  const wave = await (id ? videoWave : trackWave)(source.id as string, Number(source.duration));
  return new Response(new Uint8Array(wave), { headers: { "Content-Type": "application/octet-stream", "Cache-Control": "private, max-age=86400" } });
}
