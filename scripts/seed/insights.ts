import { createHash } from "node:crypto";
import { batch, run } from "../../lib/db";
import { rng } from "./random";
import { pick, seedViewers, type Weights } from "./viewers";

const DAY = 86_400_000;
const SITES: Weights = { "google.com": 46, "facebook.com": 13, "reddit.com": 11, "x.com": 9, "whatsapp.com": 7, "discord.com": 5, "instagram.com": 4, "bing.com": 3, "news.ycombinator.com": 2 };
const CLICKS: Record<string, number> = { best: 0.052, recent: 0.034, specific: 0.041, playlist: 0.019, subscribe: 0.008, channel: 0.006 };
const SUBTITLES: Weights = { en: 58, es: 13, pt: 7, de: 5, fr: 5, hi: 4, ja: 4, ko: 2, it: 2 };
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const LOYAL = 250;
const midnight = () => new Date().setHours(0, 0, 0, 0);
const falling = (list: string[]): Weights => Object.fromEntries(list.map((x, i) => [x.replaceAll("'", "''"), 10 / (i + 1.4)]));

function searches(title: string, tags: string[], channel: string) {
  const words = title.toLowerCase().split(/[:(|–—]/)[0].replace(/#\S+/g, "").match(/[\p{L}\p{N}'’-]+/gu) ?? [];
  const start = (n: number) => words.slice(0, n).join(" ").replace(/( (a|an|and|at|by|for|from|in|is|of|on|the|to|with))+$/, "");
  return [...new Set([start(4), ...tags.filter((t) => t !== "shorts"), start(2), channel.toLowerCase()])].filter(Boolean).slice(0, 9);
}

// The same few people watching every channel month after month, from before its other made-up views start.
async function loyalViewers() {
  const { rows: channels } = await run("select v.channel_id id, min(vv.created_at) first from video_views vv join videos v on v.id = vv.video_id where vv.viewer = 'seed' group by 1");
  const had = Number((await run("select count(*) n from video_views")).rows[0].n);
  for (const c of channels) {
    const { rows: videos } = await run("select id, duration, published_at from videos where channel_id = ? and visibility = 'public' and status = 'ready' and live is null", [c.id]);
    const random = rng(`loyal${c.id}`);
    const views = Array.from({ length: LOYAL }, (_, i) => {
      const person = LETTERS[Math.floor(random() * 64)] + LETTERS[Math.floor(random() * 64)];
      const habit = 0.35 + random() * 0.6;
      return Array.from({ length: 10 }, (_, month) => {
        const [when, which, part, chance, from] = [random(), random(), random(), random(), random()];
        const at = Math.round(Number(c.first) - (month + when) * 30.4 * DAY);
        const out = videos.filter((v) => Number(v.published_at) < at);
        const video = out[Math.floor(which * out.length)];
        if (chance > habit || !video) return [];
        const id = person + createHash("sha256").update(`${c.id} ${i} ${month}`).digest("base64url").slice(0, 22);
        return { sql: "insert or ignore into video_views (id, video_id, viewer, source, watch_seconds, created_at) values (?, ?, 'seed', ?, ?, ?)", args: [id, video.id, from < 0.5 ? "browse" : "channel", Math.round(Number(video.duration) * (0.3 + part * 0.6) * 10) / 10, at] };
      }).flat();
    }).flat();
    for (let i = 0; i < views.length; i += 500) await batch(views.slice(i, i + 500));
  }
  return Number((await run("select count(*) n from video_views")).rows[0].n) - had;
}

// What led to each made-up view: the words searched for, the other site, or the video that suggested it.
export async function seedInsights() {
  const loyal = await loyalViewers();
  if (loyal) await seedViewers();
  await run(`update video_views set subtitles = ${pick(SUBTITLES)} where viewer = 'seed' and subtitles is null and substr(id, -1) between 'a' and 'h' and video_id in (select video_id from captions)`);
  await run(`update video_views set source = 'external', detail = ${pick(SITES)} where viewer = 'seed' and source = 'direct' and substr(id, -1) < 'g'`);
  await run(`update video_views set source = 'endscreen' where viewer = 'seed' and source = 'suggested' and substr(id, -1) < '3'`);
  await run(
    `update video_views set source = 'notification' where viewer = 'seed' and source = 'browse' and substr(id, -1) < 'A'
       and created_at < (select v.published_at from videos v where v.id = video_views.video_id) + ${3 * DAY}`,
  );
  const { rows } = await run(
    `select v.id, v.title, v.tags, v.category, v.channel_id, v.is_short, v.published_at, c.name from videos v join channels c on c.id = v.channel_id
     where v.visibility = 'public' and v.status = 'ready' and v.is_short = 0 or exists (select 1 from video_views vv where vv.video_id = v.id and vv.viewer = 'seed')`,
  );
  for (const v of rows) {
    const random = rng(`origins${v.id}`);
    const near = rows
      .filter((x) => x.id !== v.id && !x.is_short)
      .map((x) => ({ id: x.id as string, weight: random() * (x.channel_id === v.channel_id ? 5 : x.category === v.category ? 2 : 0.6) }))
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 12);
    const words = searches(v.title as string, JSON.parse(v.tags as string) as string[], v.name as string);
    for (const [sources, weights] of [["'search'", falling(words)], ["'suggested', 'endscreen'", falling(near.map((x) => x.id))]] as const) {
      await run(`update video_views set detail = ${pick(weights)} where video_id = ? and viewer = 'seed' and detail is null and source in (${sources})`, [v.id]);
    }
  }

  const { rows: joins } = await run(
    "select e.id, e.channel_id, e.created_at from member_events e join users u on u.id = e.user_id where e.kind = 'join' and e.video_id is null and u.email like '%@example.com' and u.email != 'tot@example.com'",
  );
  for (const e of joins) {
    const random = rng(`join${e.id}`);
    const out = rows.filter((v) => v.channel_id === e.channel_id && !v.is_short && Number(v.published_at) < Number(e.created_at));
    if (out.length && random() < 0.7) await run("update member_events set video_id = ? where id = ?", [out[Math.floor(random() ** 2 * out.length)].id, e.id]);
  }

  const { rows: screens } = await run(
    `select e.video_id, j.value ->> 'id' id, coalesce(j.value ->> 'pick', j.value ->> 'kind') kind, (vv.created_at / ${DAY}) day, count(*) views
     from end_screens e, json_each(e.elements) j join video_views vv on vv.video_id = e.video_id and vv.viewer = 'seed' group by 1, 2, 3, 4`,
  );
  const stats = screens.map((r) => {
    const random = rng(`${r.id}${r.day}`);
    const shown = Math.round(Number(r.views) * (0.2 + random() * 0.15));
    const clicked = Math.round(shown * CLICKS[r.kind as string] * (0.4 + random() * 1.2) + random() * 0.4);
    return { sql: "insert or ignore into element_stats (video_id, element_id, day, shown, clicked) values (?, ?, ?, ?, ?)", args: [r.video_id as string, r.id as string, new Date(Number(r.day) * DAY).setHours(0, 0, 0, 0), shown, Math.min(shown, clicked)] };
  });
  for (let i = 0; i < stats.length; i += 500) await batch(stats.slice(i, i + 500));

  const { rows: posts } = await run("select id, likes, created_at from posts where community_id is null and likes > 0");
  const seen = posts.flatMap((p) => {
    const random = rng(`post${p.id}`);
    const from = Math.max(new Date(Number(p.created_at)).setHours(0, 0, 0, 0), midnight() - 120 * DAY);
    const total = Number(p.likes) * (9 + random() * 8);
    return Array.from({ length: Math.round((midnight() - from) / DAY) }, (_, d) => ({
      sql: "insert or ignore into post_impressions (post_id, day, count) values (?, ?, ?)",
      args: [p.id as string, new Date(from + d * DAY + DAY / 2).setHours(0, 0, 0, 0), Math.round((total * (0.7 + random() * 0.6)) / (d + 1.5) ** 1.7)],
    }));
  });
  for (let i = 0; i < seen.length; i += 500) await batch(seen.slice(i, i + 500));
  console.log(`insights: ${loyal} views from loyal viewers, origins for ${rows.length} videos, ${stats.length} days of end screens, ${seen.length} days of posts`);
}
