"use server";

import { addComment, commentLimit, commentMode, commentPath, commentReplies, deleteComment, editComment, heartComment, pinComment, reactToComment, takesComments, threadComments, type CommentSort, type Target } from "../comments";
import { getPlaylist } from "../playlists";
import { getPost } from "../posts";
import { channelSupers, recordPurchase } from "../purchases";
import { viewer, type Viewer } from "../session";
import { SUPER_THANKS } from "../supers";
import { getVideo } from "../videos";

const reader = (me: Viewer | null) => ({ userId: me?.id ?? null, channelId: me?.channel?.id ?? null });

async function me() {
  const user = await viewer();
  if (!user) throw new Error("Sign in first");
  return user;
}

async function open(target: Target, userId: string | null) {
  if (typeof target?.id !== "string") return false;
  if (target.kind === "post") {
    const post = await getPost(target.id, userId);
    return Boolean(post && !post.locked && post.comments !== "off");
  }
  if (target.kind === "course") return Boolean((await getPlaylist(target.id, userId))?.comments);
  if (target.kind !== "video") return false;
  const video = await getVideo(target.id, userId);
  return video?.status === "ready" && commentMode(video.commentsMode, video.madeForKids) !== "off" && !video.locked;
}

export async function loadComments(target: Target, sort: CommentSort, cursor: string | null, linked: string | null = null) {
  const user = await viewer();
  if (!(await open(target, user?.id ?? null))) return { items: [], next: null, highlight: [], limit: null };
  const clean = { kind: target.kind, id: target.id };
  const [page, highlight, limit] = await Promise.all([
    threadComments(clean, reader(user), { sort: sort === "newest" ? "newest" : "top", cursor }),
    typeof linked === "string" && !cursor ? commentPath(clean, linked, reader(user)) : [],
    user && clean.kind === "video" && !cursor ? commentLimit(clean.id, { userId: user.id, channelId: user.channel?.id ?? null }) : null,
  ]);
  return { ...page, highlight, limit };
}

export async function loadReplies(commentId: string, cursor: string | null) {
  return commentReplies(commentId, reader(await viewer()), cursor);
}

export async function postComment(target: Target, text: string, parentId: string | null) {
  const user = await me();
  if (!user.channel) return { needsChannel: true as const };
  if (!(await open(target, user.id))) return null;
  const item = await addComment(user.channel, user.id, { kind: target.kind, id: target.id }, text, parentId);
  return item && { item };
}

export async function updateComment(commentId: string, text: string) {
  return editComment(reader(await me()), commentId, text);
}

export async function removeComment(commentId: string) {
  return deleteComment(reader(await me()), commentId);
}

export async function reactComment(commentId: string, value: 1 | -1 | 0) {
  if (value !== 1 && value !== -1 && value !== 0) return;
  await reactToComment((await me()).id, commentId, value);
}

export async function heart(commentId: string, on: boolean) {
  const { channel } = await me();
  return channel ? heartComment(channel.id, commentId, on) : false;
}

export async function pin(commentId: string, on: boolean) {
  const { channel } = await me();
  return channel ? pinComment(channel.id, commentId, on) : { error: "Something went wrong" };
}

export async function buySuperThanks(videoId: string, amount: number, text: string) {
  const user = await me();
  if (!user.channel) return { needsChannel: true as const };
  if (!SUPER_THANKS.includes(amount) || typeof text !== "string") return { error: "Something went wrong. Try again later." };
  const video = await getVideo(videoId, user.id);
  if (!video || video.status !== "ready" || video.live === "live" || !takesComments(commentMode(video.commentsMode, video.madeForKids)) || video.locked || video.ownerId === user.ownerId) return { error: "Super Thanks isn't available for this video." };
  if (!(await channelSupers(video.channel.id)).thanks) return { error: "Super Thanks isn't available for this video." };
  await recordPurchase({ userId: user.id, kind: "super_thanks", item: "Super Thanks", amount, channelId: video.channel.id, videoId: video.id });
  const item = await addComment(user.channel, user.id, { kind: "video", id: video.id }, text, null, amount);
  return item ? { item } : { error: "Your comment couldn't be posted." };
}
