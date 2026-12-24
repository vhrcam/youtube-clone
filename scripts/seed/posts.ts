import { run } from "../../lib/db";
import { saveImage } from "../../lib/media";
import type { StoredPoll } from "../../lib/posts";
import { type Frame, POSTS, type SeedPost } from "./catalog";
import { rng } from "./random";

const DAY = 86_400_000;

function toPoll({ poll, answer, explanation, likes }: SeedPost, images: string[]): StoredPoll | null {
  if (!poll) return null;
  return {
    options: poll,
    base: poll.map((_, i) => Math.round(answer == null ? (likes * 2.4) / (i + 1.3) : likes * (i === answer ? 1.7 : 0.4 / (i + 1)))),
    ...(images.length && { images }),
    ...(answer != null && { answer, explanation }),
  };
}

export async function seedPosts(grab: (frame: Frame) => Promise<Buffer>) {
  const voters = (await run("select id from users where email != 'tot@example.com'")).rows.map((r) => r.id as string);
  for (const p of POSTS) {
    if ((await run("select 1 from posts where id = ?", [p.id])).rows.length) continue;
    const channel = (await run("select id, user_id from channels where handle = ?", [p.channel])).rows[0];
    const images: string[] = [];
    for (const frame of p.images ?? []) images.push((await saveImage(await grab(frame), channel.user_id as string, { width: 1280, height: 1280 }, "seed/posts")).id);
    const poll = toPoll(p, images);
    const at = Date.now() - p.daysAgo * DAY - Math.floor(Math.random() * DAY * 0.25);
    await run("insert into posts (id, channel_id, text, image_id, images, video_id, poll, likes, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?)", [
      p.id,
      channel.id as string,
      p.text,
      images[0] ?? null,
      images.length && !poll ? JSON.stringify(images) : null,
      p.video ?? null,
      poll && JSON.stringify(poll),
      p.likes,
      at,
    ]);
    const random = rng(p.id);
    for (const voter of p.poll ? voters : []) {
      if (random() < 0.3) continue;
      const option = Math.min(p.poll!.length - 1, Math.floor(random() ** 1.6 * p.poll!.length));
      await run("insert or ignore into poll_votes (post_id, user_id, option, created_at) values (?, ?, ?, ?)", [p.id, voter, option, at + DAY / 24]);
    }
  }
  console.log(`posts: ${POSTS.length}`);
}
