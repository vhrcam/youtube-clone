import { isModerator, screenComment, setPerson } from "@/lib/community";
import { run } from "@/lib/db";
import { addViewer, publish, removeViewer } from "@/lib/live";
import { addChat, currentPoll, endPoll, liveVideo, recentChat, removeChat, removeUserChat, setChatSettings, startPoll, timedOutUntil, timeoutUser, votePoll } from "@/lib/livestream";
import { premiereWindow } from "@/lib/premieres";
import { viewer } from "@/lib/session";

const bad = (message: string, status = 400) => Response.json({ error: message }, { status });

export async function GET(_req: Request, ctx: RouteContext<"/api/live/[id]/[action]">) {
  const { id, action } = await ctx.params;
  if (action !== "chat") return bad("Unknown action", 404);
  const video = await liveVideo(id);
  if (!video) return bad("Not found", 404);
  const me = await viewer();
  return Response.json({
    messages: await recentChat(id),
    settings: { slow: Number(video.chat_slow), subscribersOnly: Boolean(video.chat_subscribers) },
    poll: await currentPoll(id, me?.id),
  });
}

export async function POST(req: Request, ctx: RouteContext<"/api/live/[id]/[action]">) {
  const { id, action } = await ctx.params;
  const video = await liveVideo(id);
  if (!video) return bad("Not found", 404);
  const body = (await req.json().catch(() => ({}))) as {
    peerId?: string;
    offer?: unknown;
    answer?: unknown;
    text?: string;
    op?: string;
    messageId?: string;
    channelId?: string;
    slow?: number;
    subscribersOnly?: boolean;
    question?: string;
    options?: string[];
    end?: boolean;
    pollId?: string;
    option?: number;
  };
  const peerId = typeof body.peerId === "string" && /^[\w-]{8,64}$/.test(body.peerId) ? body.peerId : null;

  if (action === "join") {
    if (video.live !== "live") return bad("This stream has ended", 410);
    if (!peerId || !body.offer) return bad("Missing offer");
    publish(`broadcast:${id}`, "join", { peerId, offer: body.offer });
    const count = addViewer(id, peerId);
    publish(`live:${id}`, "viewers", { count });
    publish(`broadcast:${id}`, "viewers", { count });
    await run("update videos set peak_viewers = max(peak_viewers, ?) where id = ?", [count, id]);
    return Response.json({ ok: true });
  }

  if (action === "attend") {
    if (video.live !== "upcoming" && !premiereWindow(video, Date.now())) return bad("This premiere has ended", 410);
    if (!peerId) return bad("Missing peer");
    const count = addViewer(id, peerId);
    publish(`live:${id}`, "viewers", { count });
    return Response.json({ ok: true, count });
  }

  if (action === "leave") {
    if (!peerId) return bad("Missing peer");
    publish(`broadcast:${id}`, "leave", { peerId });
    const count = removeViewer(id, peerId);
    publish(`live:${id}`, "viewers", { count });
    publish(`broadcast:${id}`, "viewers", { count });
    return Response.json({ ok: true });
  }

  if (action === "answer") {
    const me = await viewer();
    if (me?.id !== video.user_id) return bad("Not your stream", 403);
    if (!peerId || !body.answer) return bad("Missing answer");
    publish(`peer:${peerId}`, "answer", { answer: body.answer });
    return Response.json({ ok: true });
  }

  if (action === "chat") {
    const me = await viewer();
    if (!me) return bad("Sign in to chat", 401);
    if (!me.channel) return bad("Create a channel to chat", 403);
    if (video.live !== "live" && video.live !== "upcoming" && !premiereWindow(video, Date.now())) return bad("Chat is disabled for this live stream", 410);
    const text = String(body.text ?? "").trim();
    if (!text) return bad("Say something");
    const owner = video.channel_id as string;
    if (!(await isModerator(owner, me.channel.id))) {
      const wait = timedOutUntil(id, me.channel.id);
      if (wait) return bad(`You've been put in a timeout. You can chat again in ${Math.ceil(wait / 60_000)} minute${wait > 60_000 ? "s" : ""}.`, 403);
      if (video.chat_subscribers) {
        const { rows } = await run("select 1 from subscriptions where user_id = ? and channel_id = ?", [me.id, owner]);
        if (!rows.length) return bad("Subscribers-only mode is on. Subscribe to this channel to chat.", 403);
      }
      const slow = Number(video.chat_slow);
      if (slow) {
        const { rows } = await run("select max(created_at) last from live_chat where video_id = ? and channel_id = ?", [id, me.channel.id]);
        const left = Number(rows[0]?.last ?? 0) + slow * 1000 - Date.now();
        if (left > 0) return bad(`Slow mode is on. You can send another message in ${Math.ceil(left / 1000)} seconds.`, 429);
      }
    }
    if ((await screenComment(video.channel_id as string, me.channel.id, text)) !== "published")
      return Response.json({ message: { id: crypto.randomUUID(), text: text.slice(0, 200), createdAt: Date.now(), author: me.channel }, held: true });
    return Response.json({ message: await addChat(id, me.channel, text) });
  }

  if (action === "vote") {
    const me = await viewer();
    if (!me) return bad("Sign in to vote", 401);
    const poll = await votePoll(id, String(body.pollId ?? ""), me.id, Number(body.option));
    return poll ? Response.json({ poll }) : bad("This poll has ended", 410);
  }

  if (action === "poll") {
    const me = await viewer();
    if (!me?.channel || !(await isModerator(video.channel_id as string, me.channel.id))) return bad("Only the channel and its moderators can do that", 403);
    if (body.end) {
      await endPoll(id);
      return Response.json({ ok: true });
    }
    const question = String(body.question ?? "").trim().slice(0, 140);
    const options = (Array.isArray(body.options) ? body.options : []).map((o) => String(o).trim().slice(0, 30)).filter(Boolean).slice(0, 4);
    if (!question) return bad("Ask a question");
    if (options.length < 2) return bad("Add at least 2 options");
    return Response.json({ poll: await startPoll(id, question, options) });
  }

  if (action === "moderate" || action === "settings") {
    const me = await viewer();
    const owner = video.channel_id as string;
    if (!me?.channel || !(await isModerator(owner, me.channel.id))) return bad("Only the channel and its moderators can do that", 403);
    if (action === "settings") return Response.json({ settings: await setChatSettings(id, { slow: Number(body.slow) || 0, subscribersOnly: Boolean(body.subscribersOnly) }) });
    const target = typeof body.channelId === "string" ? body.channelId : "";
    if (body.op === "remove" && typeof body.messageId === "string") await removeChat(id, [body.messageId]);
    else if (body.op === "timeout" && target && target !== owner) {
      timeoutUser(id, target);
      if (typeof body.messageId === "string") await removeChat(id, [body.messageId]);
    } else if (body.op === "hide" && target && target !== owner) {
      await setPerson(owner, target, "hidden", true);
      await removeUserChat(id, target);
    } else return bad("Unknown moderation action");
    return Response.json({ ok: true });
  }

  return bad("Unknown action", 404);
}
