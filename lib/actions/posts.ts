"use server";

import { access } from "../access";
import { getChannel } from "../channels";
import { isModerator, postBlock, screenPost, setPerson } from "../community";
import { batch, placeholders, run } from "../db";
import { newId } from "../ids";
import { deleteMedia } from "../media";
import { membershipsOpen } from "../memberships";
import { getPlaylist } from "../playlists";
import { announcePost, channelPosts, communityPosts, type CommunitySort, getPost, type StoredPoll } from "../posts";
import { viewer } from "../session";
import { readDefaults } from "../videoOptions";

async function me() {
  const user = await viewer();
  if (!user) throw new Error("Sign in first");
  return user;
}

const lockedFor = async (postId: string, userId: string) => {
  const post = await getPost(postId, userId);
  return !post || post.locked || post.scheduledAt !== null;
};

export type PostInput = {
  text: string;
  images?: string[];
  poll?: { options: { text: string; image: string | null }[]; answer: number | null; explanation: string };
  videoId?: string;
  membersOnly?: boolean;
  scheduledAt?: number | null;
  communityId?: string;
};

const NOT_ALLOWED = {
  off: "This community isn't taking posts right now",
  subscribe: "Subscribe to post in this community",
  wait: "You can post here after you've been subscribed for a while",
};

const LONGEST = 5000;
const YEAR = 365 * 86_400_000;

function toPoll({ options: raw, answer, explanation }: NonNullable<PostInput["poll"]>): StoredPoll | { error: string } {
  const quiz = answer != null;
  const options = raw.map((o, i) => ({ text: String(o.text).trim(), image: o.image, i })).filter((o) => o.text || o.image);
  const pictures = options.filter((o) => o.image).length;
  if (options.length < 2 || options.length > 4) return { error: quiz ? "Quizzes need 2 to 4 answers" : "Polls need 2 to 4 options" };
  if (pictures && pictures < options.length) return { error: quiz ? "Add an image to every answer" : "Add an image to every option" };
  if (quiz && options.some((o) => !o.text)) return { error: "Every answer needs some text" };
  const longest = quiz ? (pictures ? 30 : 80) : pictures ? 36 : 65;
  const right = options.findIndex((o) => o.i === answer);
  if (quiz && right < 0) return { error: "Mark the correct answer" };
  return {
    options: options.map((o) => o.text.slice(0, longest)),
    ...(pictures && { images: options.map((o) => o.image!) }),
    ...(quiz && { answer: right, explanation: String(explanation).trim().slice(0, 500) }),
  };
}

const badTime = (at: number) => (!(at > Date.now()) ? "Choose a time in the future" : at > Date.now() + 2 * YEAR ? "Choose a time in the next 2 years" : null);

export async function createPost(input: PostInput): Promise<{ error: string } | { id: string; held: boolean }> {
  const user = await me();
  if (!user.channel) return { error: "Create a channel to post" };
  const communityId = input.communityId && input.communityId !== user.channel.id ? String(input.communityId) : null;
  const block = communityId && (await postBlock(communityId, { userId: user.id, channelId: user.channel.id }));
  if (block) return { error: NOT_ALLOWED[block] };
  const text = String(input.text).trim().slice(0, LONGEST);
  const scheduledAt = communityId || input.scheduledAt == null ? null : Number(input.scheduledAt);
  const late = scheduledAt == null ? null : badTime(scheduledAt);
  if (late) return { error: late };
  const poll = input.poll ? toPoll(input.poll) : null;
  if (poll && "error" in poll) return poll;
  if (poll && !text) return { error: "Add a question" };
  const images = poll ? [] : (input.images ?? []).map(String).slice(0, 10);
  const media = [...images, ...(poll?.images ?? [])];
  if (media.length) {
    const { rows } = await run(`select id from media where owner_id = ? and id in (${placeholders(media.length)})`, [user.ownerId, ...media]);
    if (rows.length < new Set(media).size) return { error: "Something went wrong with an image. Try again." };
  }
  const attached = Boolean(poll || images.length);
  const videoId = !attached && !communityId && input.videoId ? String(input.videoId) : null;
  if (videoId) {
    const { rows } = await run("select 1 from videos where id = ? and visibility != 'private' and status = 'ready'", [videoId]);
    if (!rows.length) return { error: "We couldn't find that video" };
  }
  const link = !attached && !videoId ? text.match(/[?&]list=([\w-]+)/)?.[1] : null;
  const list = link ? await getPlaylist(link, user.ownerId) : null;
  if (!text && !images.length && !videoId) return { error: "Write something to post" };
  const membersOnly = !communityId && Boolean(input.membersOnly) && (await membershipsOpen(user.channel.id));
  const words = [text, ...(poll?.options ?? [])].join("\n");
  const status = communityId ? await screenPost(communityId, user.channel.id, words) : "published";
  const { rows: settings } = await run("select upload_defaults from channels where id = ?", [user.channel.id]);
  const comments = !communityId && readDefaults(settings[0]?.upload_defaults).comments === "off" ? "off" : "on";
  const id = newId();
  await run("insert into posts (id, channel_id, text, image_id, images, video_id, playlist_id, poll, created_at, scheduled_at, members_only, comments, community_id, status) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", [
    id,
    user.channel.id,
    text,
    media[0] ?? null,
    images.length ? JSON.stringify(images) : null,
    videoId,
    list?.kind === "custom" && list.visibility !== "private" ? list.dbId : null,
    poll && JSON.stringify(poll),
    Date.now(),
    scheduledAt,
    membersOnly ? 1 : 0,
    comments,
    communityId,
    status,
  ]);
  if (scheduledAt == null && !communityId) await announcePost(id);
  return { id, held: status === "held" };
}

export async function moreChannelPosts(channelId: string, view: "published" | "scheduled", cursor: string) {
  const [user, channel] = await Promise.all([viewer(), getChannel(channelId)]);
  const own = user?.channel?.id === channelId;
  if (!channel || (!own && (channel.hidden || view === "scheduled"))) return { items: [], next: null };
  return channelPosts(channelId, user?.id ?? null, { cursor, view });
}

export async function moreCommunityPosts(channelId: string, sort: CommunitySort, cursor: string) {
  const [user, channel] = await Promise.all([viewer(), getChannel(channelId)]);
  if (!channel?.community || channel.hidden) return { items: [], next: null };
  return communityPosts(channelId, { id: user?.id ?? null, channelId: user?.channel?.id ?? null }, { sort, cursor });
}

const STATUS = { approve: "published", hold: "held", remove: "removed" };

export async function moderatePosts(ids: string[], action: keyof typeof STATUS | "hide") {
  const [user, team] = await Promise.all([me(), access("edit")]);
  const mine = [user.channel?.id, team?.channel.id];
  const wanted = ids.slice(0, 100);
  const { rows } = await run(`select id, community_id, channel_id from posts where community_id is not null and id in (${placeholders(wanted.length)})`, wanted);
  for (const p of rows) {
    const community = p.community_id as string;
    if (!(await Promise.all(mine.map((channel) => isModerator(community, channel)))).includes(true)) continue;
    if (action === "hide") await setPerson(community, p.channel_id as string, "hidden", true);
    else await run("update posts set status = ? where id = ?", [STATUS[action], p.id]);
  }
}

async function ownPost(id: string) {
  const user = await me();
  const { rows } = await run("select * from posts where id = ? and channel_id = ?", [id, user.channel?.id ?? ""]);
  if (!rows.length) throw new Error("Post not found");
  return rows[0];
}

export async function editPost(id: string, change: { text: string; scheduledAt?: number }): Promise<{ error: string } | { ok: true }> {
  const post = await ownPost(id);
  const text = String(change.text).trim().slice(0, LONGEST);
  const waiting = post.scheduled_at != null;
  if (post.poll && !waiting) return { error: "You can't edit a poll after it's posted" };
  if (!text && (post.poll || !(post.image_id || post.video_id))) return { error: post.poll ? "Add a question" : "Write something to post" };
  const at = waiting ? Number(change.scheduledAt ?? post.scheduled_at) : null;
  const late = at != null && at !== Number(post.scheduled_at) ? badTime(at) : null;
  if (late) return { error: late };
  const community = post.community_id as string | null;
  const status = community && post.status === "published" ? await screenPost(community, post.channel_id as string, text) : post.status;
  const { rows } = await run(
    waiting ? "update posts set text = ?, scheduled_at = ? where id = ? and scheduled_at is not null returning id" : "update posts set text = ?, edited_at = ?, status = ? where id = ? returning id",
    waiting ? [text, at, id] : [text, Date.now(), status, id],
  );
  return rows.length ? { ok: true } : { error: "This post was just published" };
}

export async function setPostComments(id: string, on: boolean) {
  await ownPost(id);
  await run("update posts set comments = ? where id = ?", [on ? "on" : "off", id]);
}

export async function deletePost(id: string) {
  const post = await ownPost(id);
  if (!(await access("manage"))) return;
  const poll = post.poll ? (JSON.parse(post.poll as string) as StoredPoll) : null;
  const media = [post.image_id as string | null, ...(post.images ? (JSON.parse(post.images as string) as string[]) : []), ...(poll?.images ?? [])];
  await run("delete from posts where id = ?", [id]);
  await deleteMedia([...new Set(media.filter((m) => m !== null))]);
}

export async function reactToPost(id: string, value: 1 | -1 | 0) {
  const user = await me();
  if (await lockedFor(id, user.id)) return;
  const { rows } = await run("select value from post_reactions where post_id = ? and user_id = ?", [id, user.id]);
  const old = Number(rows[0]?.value ?? 0);
  if (old === value) return;
  const delta = (v: number, side: number) => (v === side ? 1 : 0);
  await batch([
    value
      ? { sql: "insert into post_reactions (post_id, user_id, value, created_at) values (?, ?, ?, ?) on conflict (post_id, user_id) do update set value = excluded.value", args: [id, user.id, value, Date.now()] }
      : { sql: "delete from post_reactions where post_id = ? and user_id = ?", args: [id, user.id] },
    {
      sql: "update posts set likes = max(0, likes + ?), dislikes = max(0, dislikes + ?) where id = ?",
      args: [delta(value, 1) - delta(old, 1), delta(value, -1) - delta(old, -1), id],
    },
  ]);
}

export async function votePoll(id: string, option: number) {
  const user = await me();
  if (await lockedFor(id, user.id)) return null;
  const { rows } = await run("select poll from posts where id = ?", [id]);
  const poll = rows[0]?.poll ? (JSON.parse(rows[0].poll as string) as { options: string[]; answer?: number; explanation?: string }) : null;
  if (!poll || option < 0 || option >= poll.options.length) return null;
  if (poll.answer != null) {
    await run("insert or ignore into poll_votes (post_id, user_id, option, created_at) values (?, ?, ?, ?)", [id, user.id, option, Date.now()]);
    return { answer: poll.answer, explanation: poll.explanation || null };
  }
  await run("insert into poll_votes (post_id, user_id, option, created_at) values (?, ?, ?, ?) on conflict (post_id, user_id) do update set option = excluded.option", [
    id,
    user.id,
    option,
    Date.now(),
  ]);
  return null;
}
