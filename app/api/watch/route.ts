import { cookies } from "next/headers";
import { newId } from "@/lib/ids";
import { viewer } from "@/lib/session";
import { getVideo } from "@/lib/videos";
import { startView, trackView } from "@/lib/watch";

const places = (list: unknown) => (Array.isArray(list) ? list.slice(0, 500).filter((n) => Number.isInteger(n) && n >= 0 && n < 100) : []);

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body.v !== "string") return new Response(null, { status: 400 });
  const [me, jar] = await Promise.all([viewer(), cookies()]);
  const anon = typeof body.anon === "string" && /^[\w-]{8,40}$/.test(body.anon) ? `e${body.anon}` : null;
  let key = anon ?? jar.get("vk")?.value ?? null;
  if (!me && !key) {
    key = newId();
    jar.set("vk", key, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  }
  const who = { userId: anon ? null : (me?.id ?? null), viewer: anon ?? (me ? null : key), record: Boolean(me && !me.historyPaused && !anon) };

  if (body.type === "start") {
    const video = await getVideo(body.v, me?.id);
    if (!video || (video.status !== "ready" && !video.replay) || video.locked) return new Response(null, { status: 404 });
    const view = await startView(video.id, who, { source: String(body.source), detail: body.detail, list: typeof body.list === "string" ? body.list : null }, Number(body.t) || 0);
    return Response.json({ view });
  }
  if (body.type === "beat" && typeof body.view === "string") {
    const subtitles = typeof body.subtitles === "string" && /^[\w-]{2,20}$/.test(body.subtitles) ? body.subtitles : null;
    const finished = await trackView(body.view, body.v, who, { position: Number(body.t) || 0, watched: Number(body.watched) || 0, parts: places(body.parts), starts: places(body.starts), subtitles });
    return Response.json({ finished });
  }
  return new Response(null, { status: 400 });
}
