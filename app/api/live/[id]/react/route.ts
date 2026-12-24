import { react } from "@/lib/live";
import { chatOpen, liveVideo } from "@/lib/livestream";
import { REACTIONS } from "@/lib/reactionTypes";
import { viewer } from "@/lib/session";
import { streamAccess } from "@/lib/stream";

const reply = (status: number) => new Response(null, { status });

export async function POST(req: Request, ctx: RouteContext<"/api/live/[id]/react">) {
  const { id } = await ctx.params;
  const [me, video] = await Promise.all([viewer(), liveVideo(id)]);
  if (!video || !(await streamAccess(id, true))) return reply(404);
  if (!me) return reply(401);
  if (!chatOpen(video) || !video.chat_reactions) return reply(410);
  const { counts } = (await req.json().catch(() => ({}))) as { counts?: number[] };
  if (!Array.isArray(counts)) return reply(400);
  REACTIONS.forEach((_, kind) => {
    const count = Math.min(10, Math.max(0, Math.round(Number(counts[kind]) || 0)));
    if (count) react(id, kind, count);
  });
  return reply(204);
}
