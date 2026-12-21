"use server";

import { batch, run } from "../db";
import { newId } from "../ids";
import { saveUpload } from "../media";
import { membershipsOpen } from "../memberships";
import { notify } from "../notifications";
import { viewer } from "../session";

async function me() {
  const user = await viewer();
  if (!user) throw new Error("Sign in first");
  return user;
}

const lockedFor = async (postId: string, userId: string) => {
  const { rows } = await run(
    `select 1 from posts p join channels c on c.id = p.channel_id where p.id = ? and p.members_only = 1 and c.user_id != ?
       and not exists (select 1 from memberships m where m.user_id = ? and m.channel_id = p.channel_id and (m.cancelled_at is null or m.renews_at > ?))`,
    [postId, userId, userId, Date.now()],
  );
  return rows.length > 0;
};

const videoIdFrom = (raw: string) => {
  const text = raw.trim();
  const match = text.match(/[?&]v=([\w-]{11})/) ?? text.match(/\/shorts\/([\w-]{11})/) ?? text.match(/^([\w-]{11})$/);
  return match?.[1] ?? null;
};

export async function createPost(form: FormData): Promise<{ error: string } | { id: string }> {
  const user = await me();
  if (!user.channel) return { error: "Create a channel to post" };
  const text = String(form.get("text") ?? "").trim().slice(0, 5000);
  const kept = (JSON.parse(String(form.get("poll") ?? "[]")) as string[]).map((o, i) => [String(o).trim().slice(0, 65), i] as const).filter(([o]) => o);
  const options = kept.map(([o]) => o);
  const quiz = form.get("answer") != null;
  const answer = kept.findIndex(([, i]) => i === Number(form.get("answer")));
  const explanation = String(form.get("explanation") ?? "").trim().slice(0, 350);
  const link = String(form.get("video") ?? "");
  const file = form.get("image");
  if (quiz && (options.length < 2 || options.length > 4)) return { error: "Quizzes need 2 to 4 options" };
  if (quiz && answer < 0) return { error: "Mark the correct answer" };
  if (options.length === 1 || options.length > 5) return { error: "Polls need 2 to 5 options" };
  if (options.length && !text) return { error: "Add a question for your poll" };
  let videoId: string | null = null;
  if (link.trim()) {
    videoId = videoIdFrom(link);
    const { rows } = videoId ? await run("select 1 from videos where id = ? and visibility != 'private' and status = 'ready'", [videoId]) : { rows: [] };
    if (!rows.length) return { error: "We couldn't find that video" };
  }
  const image = file instanceof File && file.size ? await saveUpload(file, user.id, { width: 1600, height: 1600 }) : null;
  if (!text && !image && !videoId) return { error: "Write something to post" };
  const membersOnly = form.get("membersOnly") === "1" && (await membershipsOpen(user.channel.id));
  const id = newId();
  await run("insert into posts (id, channel_id, text, image_id, video_id, poll, created_at, members_only) values (?, ?, ?, ?, ?, ?, ?, ?)", [
    id,
    user.channel.id,
    text,
    image?.id ?? null,
    videoId,
    options.length ? JSON.stringify(quiz ? { options, answer, explanation } : { options }) : null,
    Date.now(),
    membersOnly ? 1 : 0,
  ]);
  const subs = membersOnly
    ? await run("select user_id from memberships where channel_id = ? and (cancelled_at is null or renews_at > ?)", [user.channel.id, Date.now()])
    : await run("select user_id from subscriptions where channel_id = ? and notify != 'none'", [user.channel.id]);
  for (const s of subs.rows) await notify({ userId: s.user_id as string, type: "post", actorChannelId: user.channel.id, postId: id });
  return { id };
}

async function ownPost(id: string) {
  const user = await me();
  const { rows } = await run("select p.id from posts p join channels c on c.id = p.channel_id where p.id = ? and c.user_id = ?", [id, user.id]);
  if (!rows.length) throw new Error("Post not found");
  return user;
}

export async function editPost(id: string, text: string) {
  await ownPost(id);
  await run("update posts set text = ?, edited_at = ? where id = ?", [text.trim().slice(0, 5000), Date.now(), id]);
  return { ok: true as const };
}

export async function deletePost(id: string) {
  await ownPost(id);
  await run("delete from posts where id = ?", [id]);
  return { ok: true as const };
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
