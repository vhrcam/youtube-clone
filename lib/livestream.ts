import "server-only";
import { isModerator } from "./community";
import { run } from "./db";
import { newId } from "./ids";
import { publish } from "./live";
import { mediaUrl } from "./media";
import { memberBadges, membership } from "./memberships";
import { premiereWindow } from "./premieres";
import { pinnedAs } from "./supers";
import { timeoutLabel } from "./timeouts";

export async function liveVideo(id: string) {
  const { rows } = await run(
    `select v.id, v.live, v.visibility, v.premiere_at, v.duration, v.chat_slow, v.chat_subscribers, v.chat_members, v.chat_reactions, v.chat_pinned, v.made_for_kids, c.user_id, c.id channel_id
     from videos v join channels c on c.id = v.channel_id where v.id = ?`,
    [id],
  );
  return rows[0] ?? null;
}

type Video = NonNullable<Awaited<ReturnType<typeof liveVideo>>>;

export const chatOpen = (video: Video, now = Date.now()) => !video.made_for_kids && (video.live === "live" || video.live === "upcoming" || premiereWindow(video, now) !== null);

export async function chatBlock(video: Video, userId: string, channelId: string): Promise<string | null> {
  const owner = video.channel_id as string;
  if (await isModerator(owner, channelId)) return null;
  const left = await timeoutLeft(video.id as string, channelId);
  if (left > 0) return `You've been put in a timeout. You can chat again in ${timeoutLabel(left)}.`;
  if (video.chat_members && !(await membership(userId, owner))) return "Members-only mode is on. Join this channel to chat.";
  if (!video.chat_subscribers) return null;
  const { rows } = await run("select 1 from subscriptions where user_id = ? and channel_id = ?", [userId, owner]);
  return rows.length ? null : "Subscribers-only mode is on. Subscribe to this channel to chat.";
}

export type ChatExtra = { kind: "super_chat" | "super_sticker" | "milestone"; amount: number; sticker: string | null };

async function marks(owner: string, authors: string[]) {
  const [badges, mods] = await Promise.all([memberBadges(owner, authors), run("select person_id from channel_people where channel_id = ? and role in ('manager', 'moderator')", [owner])]);
  return (id: string) => ({ badge: badges[id] && { url: badges[id].url, label: badges[id].label }, moderator: mods.rows.some((r) => r.person_id === id) || undefined });
}

const authorMarks = async (videoIdValue: string, authorId: string) => {
  const { rows } = await run("select channel_id from videos where id = ?", [videoIdValue]);
  return (await marks(rows[0].channel_id as string, [authorId]))(authorId);
};

type Author = { id: string; handle: string; name: string; avatar: string | null };

export async function addChat(videoIdValue: string, channel: Author, text: string, extra?: ChatExtra) {
  const message = {
    id: newId(),
    text: text.trim().slice(0, extra ? 350 : 200),
    createdAt: Date.now(),
    author: channel,
    kind: extra?.kind === "milestone" ? ("member" as const) : (extra?.kind ?? ("text" as const)),
    amount: extra?.kind === "milestone" ? undefined : extra?.amount,
    sticker: extra?.sticker ?? undefined,
    ...(await authorMarks(videoIdValue, channel.id)),
    milestone: extra?.kind === "milestone" ? { months: extra.amount } : undefined,
  };
  await run("insert into live_chat (id, video_id, channel_id, text, created_at, kind, amount, sticker) values (?, ?, ?, ?, ?, ?, ?, ?)", [
    message.id,
    videoIdValue,
    channel.id,
    message.text,
    message.createdAt,
    extra?.kind ?? "text",
    extra?.amount ?? null,
    extra?.sticker ?? null,
  ]);
  publish(`live:${videoIdValue}`, "chat", message);
  return message;
}

export async function holdChat(videoIdValue: string, author: Author, text: string) {
  const message = { id: newId(), text: text.trim().slice(0, 200), createdAt: Date.now(), author, ...(await authorMarks(videoIdValue, author.id)) };
  await run("insert into held_chat (id, video_id, channel_id, text, created_at) values (?, ?, ?, ?, ?)", [message.id, videoIdValue, author.id, message.text, message.createdAt]);
  publish(`mods:${videoIdValue}`, "chat", { ...message, held: true });
  return message;
}

export async function reviewChat(videoIdValue: string, id: string, show: boolean) {
  const { rows } = await run("delete from held_chat where id = ? and video_id = ? returning channel_id, text, created_at", [id, videoIdValue]);
  if (!rows[0]) return;
  if (!show) return publish(`mods:${videoIdValue}`, "removed", { ids: [id] });
  await run("insert into live_chat (id, video_id, channel_id, text, created_at) values (?, ?, ?, ?, ?)", [id, videoIdValue, rows[0].channel_id, rows[0].text, rows[0].created_at]);
  publish(`live:${videoIdValue}`, "chat", await pinnedChat(videoIdValue, id));
}

export type ChatSettings = { slow: number; subscribersOnly: boolean; membersOnly?: boolean; reactions?: boolean };
export const SLOW_OPTIONS = [0, 5, 10, 30, 60, 120, 300];

export const timeoutUser = (videoIdValue: string, channelId: string, seconds: number) =>
  run("insert into chat_timeouts (video_id, channel_id, until) values (?, ?, ?) on conflict (video_id, channel_id) do update set until = excluded.until", [videoIdValue, channelId, Date.now() + seconds * 1000]);

async function timeoutLeft(videoIdValue: string, channelId: string) {
  const { rows } = await run("select until from chat_timeouts where video_id = ? and channel_id = ?", [videoIdValue, channelId]);
  return Math.ceil((Number(rows[0]?.until ?? 0) - Date.now()) / 1000);
}

export async function removeChat(videoIdValue: string, ids: string[]) {
  for (const id of ids) {
    await run("delete from live_chat where id = ? and video_id = ?", [id, videoIdValue]);
    await run("delete from held_chat where id = ? and video_id = ?", [id, videoIdValue]);
    await run("update videos set chat_pinned = null where id = ? and chat_pinned = ?", [videoIdValue, id]);
  }
  publish(`live:${videoIdValue}`, "removed", { ids });
}

export async function removeUserChat(videoIdValue: string, channelId: string) {
  const { rows } = await run("select id from live_chat where video_id = ? and channel_id = ? union select id from held_chat where video_id = ? and channel_id = ?", [videoIdValue, channelId, videoIdValue, channelId]);
  await removeChat(videoIdValue, rows.map((r) => r.id as string));
}

export async function setChatSettings(videoIdValue: string, s: ChatSettings) {
  const settings = { slow: SLOW_OPTIONS.includes(s.slow) ? s.slow : 0, subscribersOnly: Boolean(s.subscribersOnly), membersOnly: Boolean(s.membersOnly), reactions: s.reactions !== false };
  await run("update videos set chat_slow = ?, chat_subscribers = ?, chat_members = ?, chat_reactions = ? where id = ?", [
    settings.slow,
    settings.subscribersOnly ? 1 : 0,
    settings.membersOnly ? 1 : 0,
    settings.reactions ? 1 : 0,
    videoIdValue,
  ]);
  publish(`live:${videoIdValue}`, "chatSettings", settings);
  return settings;
}

export type LivePoll = { id: string; question: string; options: string[]; counts: number[]; total: number; ended: boolean; mine: number | null };

async function pollState(pollId: string, userId: string | null | undefined): Promise<LivePoll | null> {
  const { rows } = await run("select id, question, options, ended_at from live_polls where id = ?", [pollId]);
  const p = rows[0];
  if (!p) return null;
  const options = JSON.parse(p.options as string) as string[];
  const [votes, mine] = await Promise.all([
    run("select option, count(*) n from live_poll_votes where poll_id = ? group by option", [pollId]),
    userId ? run("select option from live_poll_votes where poll_id = ? and user_id = ?", [pollId, userId]) : { rows: [] },
  ]);
  const counts = options.map((_, i) => Number(votes.rows.find((v) => Number(v.option) === i)?.n ?? 0));
  return { id: pollId, question: p.question as string, options, counts, total: counts.reduce((a, b) => a + b, 0), ended: p.ended_at != null, mine: mine.rows[0] ? Number(mine.rows[0].option) : null };
}

export async function currentPoll(videoIdValue: string, userId: string | null | undefined) {
  const { rows } = await run("select id from live_polls where video_id = ? and ended_at is null order by created_at desc limit 1", [videoIdValue]);
  return rows[0] ? pollState(rows[0].id as string, userId) : null;
}

const broadcastPoll = async (videoIdValue: string, pollId: string) => {
  const poll = await pollState(pollId, null);
  if (poll) publish(`live:${videoIdValue}`, "poll", { ...poll, mine: undefined });
  return poll;
};

export async function startPoll(videoIdValue: string, question: string, options: string[]) {
  await endPoll(videoIdValue);
  const id = newId();
  await run("insert into live_polls (id, video_id, question, options, created_at) values (?, ?, ?, ?, ?)", [id, videoIdValue, question, JSON.stringify(options), Date.now()]);
  return broadcastPoll(videoIdValue, id);
}

export async function endPoll(videoIdValue: string) {
  const { rows } = await run("update live_polls set ended_at = ? where video_id = ? and ended_at is null returning id", [Date.now(), videoIdValue]);
  for (const r of rows) {
    const poll = await broadcastPoll(videoIdValue, r.id as string);
    if (poll) await postResults(videoIdValue, poll);
  }
}

async function postResults(videoIdValue: string, { question, options, counts, total }: LivePoll) {
  const id = newId();
  const results = { question, options: options.map((text, i) => ({ text, percent: total ? Math.round((counts[i] / total) * 100) : 0 })), total };
  await run("insert into live_chat (id, video_id, channel_id, text, created_at, kind) select ?, v.id, v.channel_id, ?, ?, 'poll' from videos v where v.id = ?", [id, JSON.stringify(results), Date.now(), videoIdValue]);
  publish(`live:${videoIdValue}`, "chat", await pinnedChat(videoIdValue, id));
}

export async function votePoll(videoIdValue: string, pollId: string, userId: string, option: number) {
  const poll = await pollState(pollId, userId);
  if (!poll || poll.ended || option < 0 || option >= poll.options.length) return null;
  await run("insert or ignore into live_poll_votes (poll_id, user_id, option, created_at) values (?, ?, ?, ?)", [pollId, userId, option, Date.now()]);
  await broadcastPoll(videoIdValue, pollId);
  return pollState(pollId, userId);
}

async function chatRows(videoIdValue: string, where: string, args: (string | number)[], limit: number) {
  const { rows } = await run(
    `select m.id, m.text, m.created_at, m.kind, m.amount, m.sticker, m.gifter, c.id channel_id, c.handle, c.name, c.avatar_id, v.channel_id owner
     from live_chat m join channels c on c.id = m.channel_id join videos v on v.id = m.video_id
     where m.video_id = ?${where} order by m.created_at desc limit ${limit}`,
    [videoIdValue, ...args],
  );
  return toMessages(rows.reverse());
}

export async function toMessages(rows: Record<string, unknown>[]) {
  if (!rows.length) return [];
  const marksOf = await marks(rows[0].owner as string, rows.map((r) => r.channel_id as string));
  return rows.map((r) => ({
    id: r.id as string,
    text: r.kind === "poll" ? "" : (r.text as string),
    poll: r.kind === "poll" ? (JSON.parse(r.text as string) as { question: string; options: { text: string; percent: number }[]; total: number }) : undefined,
    createdAt: Number(r.created_at),
    author: { id: r.channel_id as string, handle: r.handle as string, name: r.name as string, avatar: mediaUrl(r.avatar_id as string | null) },
    kind: (r.kind === "gift" || r.kind === "gift_received" || r.kind === "milestone" ? "member" : r.kind) as "text" | "super_chat" | "super_sticker" | "member" | "poll",
    amount: r.amount == null || r.kind === "gift" || r.kind === "milestone" ? undefined : Number(r.amount),
    milestone: r.kind === "milestone" ? { months: Number(r.amount) } : undefined,
    gift: r.kind === "gift" ? { count: Number(r.amount) } : undefined,
    giftedBy: r.kind === "gift_received" ? (r.gifter as string) : undefined,
    sticker: (r.sticker as string | null) ?? undefined,
    ...marksOf(r.channel_id as string),
  }));
}

export const recentChat = (videoIdValue: string) => chatRows(videoIdValue, "", [], 100);

export async function heldChat(videoIdValue: string) {
  const { rows } = await run(
    `select m.id, m.text, m.created_at, 'text' kind, c.id channel_id, c.handle, c.name, c.avatar_id, v.channel_id owner
     from held_chat m join channels c on c.id = m.channel_id join videos v on v.id = m.video_id
     where m.video_id = ? order by m.created_at desc limit 100`,
    [videoIdValue],
  );
  return (await toMessages(rows)).map((m) => ({ ...m, held: true }));
}

export async function pinnedChat(videoIdValue: string, messageId: unknown) {
  return typeof messageId === "string" ? ((await chatRows(videoIdValue, " and m.id = ?", [messageId], 1))[0] ?? null) : null;
}

export async function pinChat(videoIdValue: string, messageId: string | null) {
  const message = await pinnedChat(videoIdValue, messageId);
  await run("update videos set chat_pinned = ? where id = ?", [message?.id ?? null, videoIdValue]);
  publish(`live:${videoIdValue}`, "pinned", message);
  return message;
}

export async function chatTickers(videoIdValue: string) {
  const now = Date.now();
  const list = await chatRows(videoIdValue, " and (m.amount >= 500 or m.kind = 'member') and m.created_at > ?", [now - 5 * 3_600_000], 50);
  return list.filter((m) => m.createdAt + pinnedAs(m).pin > now);
}
