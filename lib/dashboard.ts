import "server-only";
import { CHANNEL_NEWS } from "./channelNews";
import { NEWS, newsLink } from "./copyrightTypes";
import { placeholders, run } from "./db";
import { formatDuration } from "./format";
import type { IconName } from "@/components/icons";
import { mediaUrl } from "./media";
import { type StoredPoll } from "./posts";
import { thumbnailUrl } from "./videos";

const DAY = 86_400_000;
const CHANNEL_TYPES = Object.keys(CHANNEL_NEWS);

export type Trend = "up" | "same" | "down";
export type Stat = { label: string; value: string; trend: Trend | null };
export type Idea = { id: string; icon: IconName; title: string; text: string; action: string; href: string };
export type Subscriber = { id: string; handle: string; name: string; avatar: string | null; subscribers: number; at: number };

const plural = (n: number, unit: string) => `${n.toLocaleString("en-US")} ${unit}${n === 1 ? "" : "s"}`;

function firstPeriod(ms: number) {
  const [days, hours, minutes] = [Math.floor(ms / DAY), Math.floor((ms % DAY) / 3_600_000), Math.floor((ms % 3_600_000) / 60_000)];
  const parts = [days && plural(days, "day"), hours && plural(hours, "hour"), !days && minutes && plural(minutes, "minute")].filter(Boolean);
  return `First ${parts.join(" ") || "minute"}`;
}

function againstUsual([mine, ...others]: number[]): Trend | null {
  if (others.length < 3) return null;
  others.sort((a, b) => a - b);
  const at = (part: number) => others[Math.round(part * (others.length - 1))];
  return mine > at(0.75) ? "up" : mine < at(0.25) ? "down" : "same";
}

const change = (now: number, before: number): Trend => (now > before ? "up" : now < before ? "down" : "same");

async function performance(channelId: string, short: number, age: number, [total, , liked]: [number, number, number]) {
  const { rows } = await run(
    `select v.duration,
       (select count(*) from video_views w where w.video_id = v.id and w.created_at < v.published_at + ?2) views,
       (select coalesce(sum(w.watch_seconds), 0) from video_views w where w.video_id = v.id and w.created_at < v.published_at + ?2) seconds,
       (select count(*) from video_reactions r where r.video_id = v.id and r.value = 1 and r.created_at < v.published_at + ?2) likes,
       (select sum(i.count) from impressions i where i.video_id = v.id and i.day < v.published_at + ?2) shown,
       (select count(*) from impressions i join video_views w on w.video_id = i.video_id and w.source = i.source and w.created_at >= i.first_at and w.created_at < i.day + ${DAY}
          where i.video_id = v.id and i.day < v.published_at + ?2) clicks
     from videos v where v.channel_id = ?1 and v.is_short = ?3 and v.status = 'ready' and v.published_at is not null order by v.published_at desc limit 10`,
    [channelId, age, short],
  );
  const list = rows.map((r) => {
    const [views, seconds, duration, shown] = [Number(r.views), Number(r.seconds), Number(r.duration), Number(r.shown ?? 0)];
    return { views, likes: Number(r.likes), average: seconds / Math.max(1, views), percentage: (seconds / Math.max(1, views * duration)) * 100, ctr: shown ? Math.min(100, (Number(r.clicks) / shown) * 100) : null };
  });
  const latest = list[0];
  const views: Stat = { label: "Views", value: total.toLocaleString("en-US"), trend: againstUsual(list.map((v) => v.views)) };
  const measured = list.filter((v) => v.views > 0);
  const rate = list.filter((v) => v.ctr != null).map((v) => v.ctr!);
  const stats: Stat[] = short
    ? [
        views,
        { label: "Average percentage viewed", value: latest.views ? `${latest.percentage.toFixed(1)}%` : "–", trend: latest.views ? againstUsual(measured.map((v) => v.percentage)) : null },
        { label: "Likes", value: liked ? liked.toLocaleString("en-US") : "–", trend: latest.likes ? againstUsual(list.map((v) => v.likes)) : null },
      ]
    : [
        ...(list.length > 1 ? [{ label: "Ranking by views", value: `${1 + list.filter((v) => v.views > latest.views).length} of ${list.length}`, trend: null }] : []),
        views,
        { label: "Impressions click-through rate", value: latest.ctr == null ? "–" : `${latest.ctr.toFixed(1)}%`, trend: latest.ctr == null ? null : againstUsual(rate) },
        { label: "Average view duration", value: latest.views ? formatDuration(latest.average) : "–", trend: latest.views ? againstUsual(measured.map((v) => v.average)) : null },
      ];
  const note = views.trend && { up: "Great job! Your views are higher than usual.", same: "Your views are about the same as usual.", down: "Your views are lower than usual." }[views.trend];
  return { period: firstPeriod(age), stats, note };
}

export async function recentSubscribers(channelId: string, since: number, sort: "recent" | "count" = "recent", limit = 3): Promise<Subscriber[]> {
  const { rows } = await run(
    `select c.id, c.handle, c.name, c.avatar_id, c.subscriber_count, s.created_at from subscriptions s
       join users u on u.id = s.user_id join channels c on c.user_id = u.id
     where s.channel_id = ? and s.created_at >= ? and u.private_subscriptions = 0 and c.hidden_at is null
     order by ${sort === "count" ? "c.subscriber_count" : "s.created_at"} desc limit ?`,
    [channelId, since, limit],
  );
  return rows.map((r) => ({ id: r.id as string, handle: r.handle as string, name: r.name as string, avatar: mediaUrl(r.avatar_id as string | null), subscribers: Number(r.subscriber_count), at: Number(r.created_at) }));
}

const MILESTONES = [100, 1_000, 10_000, 100_000, 1_000_000, 10_000_000, 100_000_000];

function achievement(kinds: [unit: string, total: number, gained: number][]) {
  for (const [unit, total, gained] of kinds) {
    const reached = MILESTONES.findLast((m) => total >= m && total - gained < m);
    if (reached) return { count: reached, unit };
  }
  return null;
}

async function ideas(channelId: string, handle: string, now: number): Promise<Idea[]> {
  const { rows } = await run(
    `select c.banner_id, c.trailer_id, c.description,
       (select count(*) from purchases where channel_id = c.id and kind like 'super_%' and created_at >= ?2) supers,
       (select count(*) from posts where channel_id = c.id and community_id is null and scheduled_at is null and created_at >= ?2) posts,
       (select count(*) from videos v where v.channel_id = c.id and v.status = 'ready' and v.is_short = 0 and v.duration >= 25 and v.published_at is not null
          and not exists (select 1 from end_screens e where e.video_id = v.id)) bare,
       (select count(*) from videos v where v.channel_id = c.id and v.status = 'ready') videos
     from channels c where c.id = ?1`,
    [channelId, now - 28 * DAY],
  );
  const c = rows[0];
  const bare = Number(c.bare);
  const all: (Idea | false)[] = [
    Number(c.supers) > 0 && {
      id: "supers",
      icon: "purchases",
      title: "Want to get more Super Chats?",
      text: "Fans who purchase Super Chats & Stickers love to be recognized! A shout-out or thank you is a great way to show you care",
      action: "Check your supers",
      href: "/studio/earn?tab=supers",
    },
    bare > 0 && {
      id: "end-screens",
      icon: "content",
      title: "Keep people watching",
      text: `${plural(bare, "video")} on your channel ${bare === 1 ? "doesn't" : "don't"} have an end screen. Use one to suggest what to watch next`,
      action: "Go to content",
      href: "/studio/content",
    },
    !c.posts && { id: "post", icon: "createPost", title: "Stay in touch between uploads", text: "Posts reach your viewers when you don't have a new video. Share an update, a picture or a poll", action: "Create post", href: `/@${handle}/posts` },
    !c.trailer_id && Number(c.videos) > 0 && { id: "trailer", icon: "movies", title: "Welcome new viewers", text: "A channel trailer plays for people who haven't subscribed yet. Show them what to expect", action: "Add a trailer", href: "/studio/customization?tab=home" },
    !c.banner_id && { id: "banner", icon: "image", title: "Give your channel a banner", text: "A banner image tells people what your channel is about as soon as they visit", action: "Add a banner", href: "/studio/customization?tab=profile" },
    !c.description && { id: "description", icon: "edit", title: "Tell people about your channel", text: "Your channel description shows up in search and on your channel page", action: "Add a description", href: "/studio/customization?tab=profile" },
  ];
  return all.filter((i) => i !== false);
}

export async function dashboard(channelId: string, handle: string, ownerId: string, now: number) {
  const month = now - 28 * DAY;
  const [channel, periods, top, videos, comments, subscribers, posts, notices, tips] = await Promise.all([
    run(
      `select c.subscriber_count, (select coalesce(sum(gained - lost), 0) from subscriber_days where channel_id = c.id and day >= ?2) gained,
         (select coalesce(sum(views), 0) from videos where channel_id = c.id) views, (select coalesce(sum(w.watch_seconds), 0) from video_views w join videos v on v.id = w.video_id where v.channel_id = c.id) seconds
       from channels c where c.id = ?1`,
      [channelId, month],
    ),
    run(
      `select w.created_at >= ?2 current, count(*) views, sum(w.watch_seconds) seconds from video_views w join videos v on v.id = w.video_id
       where v.channel_id = ?1 and w.created_at >= ?3 group by current`,
      [channelId, month, now - 56 * DAY],
    ),
    run(
      `select v.id, v.title, count(*) views from video_views w join videos v on v.id = w.video_id
       where v.channel_id = ? and w.created_at >= ? group by v.id order by views desc limit 3`,
      [channelId, now - 2 * DAY],
    ),
    run(
      `select id, title, updated_at, is_short, views, likes, comment_count, published_at from videos
       where channel_id = ? and status = 'ready' and published_at is not null order by published_at desc limit 4`,
      [channelId],
    ),
    run(
      `select m.id, m.text, m.created_at, a.handle, a.avatar_id, a.verified, v.id video_id, v.updated_at from comments m
       join videos v on v.id = m.video_id join channels a on a.id = m.channel_id
       where v.channel_id = ?1 and m.channel_id != ?1 and m.parent_id is null and m.status = 'published' and v.comments != 'off' and v.made_for_kids = 0
         and not exists (select 1 from comments r where r.parent_id = m.id and r.channel_id = ?1) order by m.created_at desc limit 3`,
      [channelId],
    ),
    recentSubscribers(channelId, month),
    run("select id, text, images, image_id, poll, likes, comment_count, created_at from posts where channel_id = ? and community_id is null and scheduled_at is null order by created_at desc limit 1", [channelId]),
    run(
      `select n.id, n.type, n.created_at, v.id video_id, v.title, a.name from notifications n left join videos v on v.id = n.video_id left join channels a on a.id = n.actor_channel_id
       where n.user_id = ? and n.created_at >= ? and ((n.type like 'copyright_%' and v.id is not null) or n.type in (${placeholders(CHANNEL_TYPES.length)})) order by n.created_at desc limit 3`,
      [ownerId, month, ...CHANNEL_TYPES],
    ),
    ideas(channelId, handle, now),
  ]);
  const c = channel.rows[0];
  const period = (current: number) => {
    const r = periods.rows.find((p) => Number(p.current) === current);
    return { views: Number(r?.views ?? 0), hours: Number(r?.seconds ?? 0) / 3600 };
  };
  const [current, before] = [period(1), period(0)];
  const published = videos.rows.map((v) => ({
    id: v.id as string,
    title: v.title as string,
    thumbnail: thumbnailUrl(v.id as string, v.updated_at, "hq720"),
    short: Boolean(v.is_short),
    counts: [Number(v.views), Number(v.comment_count), Number(v.likes)] as [number, number, number],
  }));
  const post = posts.rows[0];
  const image = post && ((JSON.parse((post.images as string | null) ?? "[]") as string[])[0] ?? (post.image_id as string | null));
  return {
    subscribers: Number(c.subscriber_count),
    gained: Number(c.gained),
    summary: { views: current.views, hours: current.hours, viewsTrend: change(current.views, before.views), hoursTrend: change(current.hours, before.hours) },
    top: top.rows.map((r) => ({ id: r.id as string, title: r.title as string, views: Number(r.views) })),
    latest: published[0] ? { ...published[0], ...(await performance(channelId, Number(published[0].short), now - Number(videos.rows[0].published_at), published[0].counts)) } : null,
    published: published.slice(1),
    comments: comments.rows.map((r) => ({
      id: r.id as string,
      text: r.text as string,
      at: Number(r.created_at),
      handle: r.handle as string,
      verified: Boolean(r.verified),
      avatar: mediaUrl(r.avatar_id as string | null),
      thumbnail: thumbnailUrl(r.video_id as string, r.updated_at, "mqdefault"),
      href: `/studio/comments?video=${r.video_id}`,
    })),
    recent: subscribers,
    post: post
      ? {
          text: (post.text as string) || (post.poll ? (JSON.parse(post.poll as string) as StoredPoll).options.join(" · ") : ""),
          image: mediaUrl(image),
          at: Number(post.created_at),
          likes: Number(post.likes),
          comments: Number(post.comment_count),
        }
      : null,
    notices: notices.rows.map((n) => ({
      id: n.id as string,
      at: Number(n.created_at),
      ...(CHANNEL_NEWS[n.type as string] ?? { text: NEWS[n.type as string](n.name as string, n.title as string), href: newsLink(n.type as string, n.video_id as string) }),
    })),
    achievement: achievement([
      ["subscribers", Number(c.subscriber_count), Number(c.gained)],
      ["views", Number(c.views), current.views],
      ["watch hours", Number(c.seconds) / 3600, current.hours],
    ]),
    ideas: tips,
  };
}
