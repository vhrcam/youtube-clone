import { heard, heardEvent, mutedFor } from "@/lib/blocks";
import { isModerator, screenChat, setPerson } from "@/lib/community";
import { run } from "@/lib/db";
import { currentGoal, endGoal, shareGoal, startGoal } from "@/lib/goals";
import {
  addChat,
  chatBlock,
  chatOpen,
  chatTickers,
  currentPoll,
  endPoll,
  heldChat,
  holdChat,
  liveVideo,
  pinChat,
  pinnedChat,
  recentChat,
  removeChat,
  removeUserChat,
  reviewChat,
  setChatSettings,
  startPoll,
  timeoutUser,
  votePoll,
} from "@/lib/livestream";
import { giftMemberships, membership, milestoneChat } from "@/lib/memberships";
import { premiereWindow } from "@/lib/premieres";
import { channelSupers, recordPurchase } from "@/lib/purchases";
import { currentQna, deleteQuestions } from "@/lib/qna";
import { viewer } from "@/lib/session";
import { streamAccess } from "@/lib/stream";
import { formatMoney, SUPER_MAX, SUPER_MIN, superTier } from "@/lib/supers";
import { TIMEOUTS } from "@/lib/timeouts";

const GOAL_MIN = 100;
const GOAL_MAX = 10_000_000;

const bad = (message: string, status = 400) => Response.json({ error: message }, { status });

export async function GET(_req: Request, ctx: RouteContext<"/api/live/[id]/[action]">) {
  const { id, action } = await ctx.params;
  if (action !== "chat") return bad("Unknown action", 404);
  const video = await liveVideo(id);
  if (!video || !(await streamAccess(id, true))) return bad("Not found", 404);
  const me = await viewer();
  const own = me?.channel?.id === video.channel_id;
  const [moderator, muted] = await Promise.all([isModerator(video.channel_id as string, me?.channel?.id), mutedFor({ userId: me?.id ?? null, channelId: me?.channel?.id ?? null })]);
  return Response.json({
    messages: heard(muted, [...(await recentChat(id)), ...(moderator ? await heldChat(id) : [])]).sort((a, b) => a.createdAt - b.createdAt),
    moderator,
    tickers: heard(muted, await chatTickers(id)),
    settings: { slow: Number(video.chat_slow), subscribersOnly: Boolean(video.chat_subscribers), membersOnly: Boolean(video.chat_members), reactions: Boolean(video.chat_reactions) },
    poll: await currentPoll(id, me?.id),
    qna: heardEvent(muted, "qna", await currentQna(id)),
    pinned: heardEvent(muted, "pinned", await pinnedChat(id, video.chat_pinned)),
    goal: await currentGoal(id),
    goals: own && Object.values(await channelSupers(video.channel_id as string)).some(Boolean),
  });
}

export async function POST(req: Request, ctx: RouteContext<"/api/live/[id]/[action]">) {
  const { id, action } = await ctx.params;
  const video = await liveVideo(id);
  if (!video || !(await streamAccess(id, true))) return bad("Not found", 404);
  const body = (await req.json().catch(() => ({}))) as {
    text?: string;
    op?: string;
    messageId?: string;
    channelId?: string;
    slow?: number;
    subscribersOnly?: boolean;
    membersOnly?: boolean;
    reactions?: boolean;
    question?: string;
    options?: string[];
    end?: boolean;
    pollId?: string;
    option?: number;
    amount?: number;
    sticker?: string;
    count?: number;
    milestone?: boolean;
    seconds?: number;
  };
  if (action === "chat") {
    const me = await viewer();
    if (!me) return bad("Sign in to chat", 401);
    if (!me.channel) return bad("Create a channel to chat", 403);
    if (!chatOpen(video)) return bad("Chat is disabled for this live stream", 410);
    const text = String(body.text ?? "").trim();
    const amount = body.amount == null ? null : Math.round(Number(body.amount));
    const sticker = typeof body.sticker === "string" && /^[\w-]{1,40}$/.test(body.sticker) ? body.sticker : null;
    const milestone = body.milestone === true && amount == null;
    if (!text && amount == null && !milestone) return bad("Say something");
    const owner = video.channel_id as string;
    const earned = milestone ? await milestoneChat(me.id, me.channel.id, id) : null;
    if (earned && "error" in earned) return bad(earned.error, 403);
    if (amount != null) {
      if (!Number.isFinite(amount) || amount < SUPER_MIN || amount > SUPER_MAX) return bad(`Choose an amount from ${formatMoney(SUPER_MIN)} to ${formatMoney(SUPER_MAX)}`);
      const supers = await channelSupers(owner);
      if (!(sticker ? supers.stickers : supers.chat)) return bad(`${sticker ? "Super Stickers aren't" : "Super Chat isn't"} available on this live stream`, 403);
      const chars = superTier(amount).chars;
      if (!sticker && text.length > chars) return bad(chars ? `At ${formatMoney(amount)} your message can be up to ${chars} characters` : `Send ${formatMoney(200)} or more to add a message`);
    }
    const blocked = await chatBlock(video, me.id, me.channel.id);
    if (blocked) return bad(blocked, 403);
    const slow = amount == null && !milestone ? Number(video.chat_slow) : 0;
    const paying = slow ? await membership(me.id, owner) : null;
    if (slow && !(paying?.renews && !paying.giftedBy) && !(await isModerator(owner, me.channel.id))) {
      const { rows } = await run("select max(created_at) last from live_chat where video_id = ? and channel_id = ?", [id, me.channel.id]);
      const left = Number(rows[0]?.last ?? 0) + slow * 1000 - Date.now();
      if (left > 0) return bad(`Slow mode is on. You can send another message in ${Math.ceil(left / 1000)} seconds.`, 429);
    }
    const screened = text ? await screenChat(owner, me.channel.id, text) : "published";
    if (screened !== "published" && amount != null) return bad("Your message can't be sent in this chat", 403);
    if (screened === "held") return Response.json({ message: await holdChat(id, me.channel, text) });
    if (screened === "hidden") return Response.json({ message: { id: crypto.randomUUID(), text: text.slice(0, 200), createdAt: Date.now(), author: me.channel } });
    if (earned) return Response.json({ message: await addChat(id, me.channel, text, { kind: "milestone", amount: earned.months, sticker: null }) });
    if (amount == null) return Response.json({ message: await addChat(id, me.channel, text) });
    const kind = sticker ? "super_sticker" : "super_chat";
    await recordPurchase({ userId: me.id, kind, item: sticker ? "Super Sticker" : "Super Chat", amount, channelId: owner, videoId: id });
    const message = await addChat(id, me.channel, text, { kind, amount, sticker });
    await shareGoal(id);
    return Response.json({ message });
  }

  if (action === "gift") {
    const me = await viewer();
    if (!me) return bad("Sign in to send gifts", 401);
    if (!me.channel) return bad("Create a channel to send gifts", 403);
    if (video.live !== "live" && !premiereWindow(video, Date.now())) return bad("You can send gifts during live streams and Premieres", 410);
    const result = await giftMemberships(id, { userId: me.id, channel: me.channel }, Math.round(Number(body.count)));
    return "error" in result ? bad(result.error, 409) : Response.json(result);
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

  if (action === "goal") {
    const me = await viewer();
    if (!me?.channel || me.channel.id !== video.channel_id) return bad("Only the channel can set a goal", 403);
    if (body.end) {
      await endGoal(id);
      return Response.json({ ok: true });
    }
    const supers = await channelSupers(me.channel.id);
    const target = Math.round(Number(body.amount));
    const label = String(body.text ?? "").trim().slice(0, 100);
    if (!supers.chat && !supers.stickers) return bad("Turn on Super Chat or Super Stickers to set a goal", 403);
    if (!(target >= GOAL_MIN && target <= GOAL_MAX)) return bad(`Choose a goal from ${formatMoney(GOAL_MIN)} to ${formatMoney(GOAL_MAX)}`);
    if (!label) return bad("Add what you'll do when you reach your goal");
    await startGoal(id, target, label);
    return Response.json({ ok: true });
  }

  if (action === "moderate" || action === "settings") {
    const me = await viewer();
    const owner = video.channel_id as string;
    if (!me?.channel || !(await isModerator(owner, me.channel.id))) return bad("Only the channel and its moderators can do that", 403);
    if (action === "settings")
      return Response.json({ settings: await setChatSettings(id, { slow: Number(body.slow) || 0, subscribersOnly: Boolean(body.subscribersOnly), membersOnly: Boolean(body.membersOnly), reactions: body.reactions }) });
    const target = typeof body.channelId === "string" ? body.channelId : "";
    if (body.op === "pin" || body.op === "unpin") {
      if (me.channel.id !== owner) return bad("Only the channel can pin messages", 403);
      return Response.json({ pinned: await pinChat(id, body.op === "pin" && typeof body.messageId === "string" ? body.messageId : null) });
    }
    if (body.op === "manager" || body.op === "moderator") {
      if (me.channel.id !== owner) return bad("Only the channel can add moderators", 403);
      await setPerson(owner, target, body.op, true);
      return Response.json({ ok: true });
    }
    if ((body.op === "show" || body.op === "reject") && typeof body.messageId === "string") await reviewChat(id, body.messageId, body.op === "show");
    else if (body.op === "remove" && typeof body.messageId === "string") await removeChat(id, [body.messageId]);
    else if (body.op === "timeout" && target && target !== owner) {
      const seconds = Number(body.seconds);
      if (!TIMEOUTS.includes(seconds)) return bad("Choose how long the timeout lasts");
      await timeoutUser(id, target, seconds);
      if (typeof body.messageId === "string") await removeChat(id, [body.messageId]);
    } else if (body.op === "hide" && target && target !== owner) {
      await setPerson(owner, target, "hidden", true);
      await removeUserChat(id, target);
      await deleteQuestions(id, { channelId: target });
    } else return bad("Unknown moderation action");
    return Response.json({ ok: true });
  }

  return bad("Unknown action", 404);
}
