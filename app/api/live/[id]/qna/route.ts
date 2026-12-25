import { screenComment } from "@/lib/community";
import { chatBlock, chatOpen, liveVideo } from "@/lib/livestream";
import { askQuestion, closeQuestion, deleteQuestions, endQna, questionList, selectQuestion, startQna } from "@/lib/qna";
import { viewer } from "@/lib/session";
import { streamAccess } from "@/lib/stream";

const bad = (message: string, status = 400) => Response.json({ error: message }, { status });

export async function GET(_req: Request, ctx: RouteContext<"/api/live/[id]/qna">) {
  const { id } = await ctx.params;
  const [me, video] = await Promise.all([viewer(), liveVideo(id)]);
  if (!me?.channel || video?.channel_id !== me.channel.id) return bad("Not found", 404);
  return Response.json({ questions: await questionList(id) });
}

export async function POST(req: Request, ctx: RouteContext<"/api/live/[id]/qna">) {
  const { id } = await ctx.params;
  const [me, video] = await Promise.all([viewer(), liveVideo(id)]);
  if (!video || !(await streamAccess(id, true))) return bad("Not found", 404);
  const body = (await req.json().catch(() => ({}))) as { op?: string; prompt?: string; text?: string; questionId?: string };
  const questionId = String(body.questionId ?? "");

  if (body.op === "ask") {
    if (!me) return bad("Sign in to ask a question", 401);
    if (!me.channel) return bad("Create a channel to ask a question", 403);
    if (!chatOpen(video)) return bad("This Q&A has ended", 410);
    const text = String(body.text ?? "").trim().slice(0, 200);
    if (!text) return bad("Ask a question");
    const blocked = await chatBlock(video, me.id, me.channel.id);
    if (blocked) return bad(blocked, 403);
    const { id: channelId, handle, name, avatar } = me.channel;
    if ((await screenComment(video.channel_id as string, channelId, text)) !== "published") return Response.json({ ok: true });
    const result = await askQuestion(id, { id: channelId, handle, name, avatar }, text);
    return "error" in result ? bad(result.error, 429) : Response.json({ ok: true });
  }

  if (video.channel_id !== me?.channel?.id) return bad("Only the channel can run a Q&A", 403);
  if (body.op === "start") {
    if (!chatOpen(video)) return bad("Start a Q&A while the stream is live", 410);
    const prompt = String(body.prompt ?? "").trim().slice(0, 200);
    if (!prompt) return bad("Add a prompt");
    return Response.json({ qna: await startQna(id, prompt) });
  }
  if (body.op === "end") await endQna(id);
  else if (body.op === "close") await closeQuestion(id);
  else if (body.op === "select") await selectQuestion(id, questionId);
  else if (body.op === "delete") await deleteQuestions(id, { id: questionId });
  else return bad("Unknown action");
  return Response.json({ ok: true });
}
