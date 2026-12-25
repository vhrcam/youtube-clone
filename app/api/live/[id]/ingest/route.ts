import { access } from "@/lib/access";
import { receiveCamera } from "@/lib/broadcast";
import { dropCamera } from "@/lib/ingest";
import { liveVideo } from "@/lib/livestream";

const MAX_CHUNK = 32 * 1024 * 1024;

const reply = (status: number) => new Response(null, { status });

export async function POST(req: Request, ctx: RouteContext<"/api/live/[id]/ingest">) {
  const { id } = await ctx.params;
  const [me, video] = await Promise.all([access("edit"), liveVideo(id)]);
  if (!me || video?.channel_id !== me.channel.id) return reply(404);
  const params = new URL(req.url).searchParams;
  const session = /^[\w-]{8,64}$/.exec(params.get("session") ?? "")?.[0];
  if (!session) return reply(400);
  if (params.has("end")) {
    dropCamera(id, session);
    return reply(204);
  }
  if (video.live === "ended") return reply(410);
  const number = (name: string, low: number, high: number) => Math.min(high, Math.max(low, Math.round(Number(params.get(name)) || 0)));
  const data = Buffer.from(await req.arrayBuffer());
  if (data.length > MAX_CHUNK) return reply(413);
  const accepted = await receiveCamera(id, session, number("n", 0, 1e9), data, {
    type: params.get("type") === "mp4" ? "mp4" : "webm",
    codec: (params.get("codec") ?? "").slice(0, 20),
    width: number("width", 128, 3840),
    height: number("height", 128, 2160),
    fps: number("fps", 10, 60),
    audio: params.has("audio"),
  });
  return reply(accepted ? 204 : 409);
}
