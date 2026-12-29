import { cookies } from "next/headers";
import { newId } from "@/lib/ids";
import { viewer } from "@/lib/session";
import { getVideo } from "@/lib/videos";
import { startView, trackView } from "@/lib/watch";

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
    const view = await startView(video.id, who, String(body.source), Number(body.t) || 0, typeof body.list === "string" ? body.list : null);
    return Response.json({ view });
  }
  if (body.type === "beat" && typeof body.view === "string") {
    const buckets = Array.isArray(body.buckets) ? body.buckets.slice(0, 100).map(Number) : [];
    const finished = await trackView(body.view, body.v, who, { position: Number(body.t) || 0, watched: Number(body.watched) || 0, buckets });
    return Response.json({ finished });
  }
  return new Response(null, { status: 400 });
}
