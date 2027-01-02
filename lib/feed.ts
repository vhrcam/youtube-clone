import "server-only";
import { cache } from "react";
import { withTests } from "./abTests";
import { run } from "./db";
import { FOR_ME } from "./memberships";
import { restrictedFilter } from "./restricted";
import { CARD_COLUMNS, LISTED, progressColumn, toCard, type VideoCard } from "./videos";

type Ranked = VideoCard & { subscribed: boolean; watched: boolean; category: string; tags: string[] };

function seeded(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

async function candidates(viewerId: string | null, shorts: boolean, teasers = false): Promise<Ranked[]> {
  const me = viewerId ?? "";
  const { rows } = await run(
    `select ${CARD_COLUMNS}, ${progressColumn(viewerId)} position, v.category, v.tags,
       exists (select 1 from subscriptions s where s.user_id = ? and (s.channel_id = v.channel_id
         or s.channel_id in (select x.channel_id from video_collaborators x where x.video_id = v.id and x.accepted_at is not null))) subscribed,
       exists (select 1 from watch_history h where h.user_id = ? and h.video_id = v.id) watched
     from videos v join channels c on c.id = v.channel_id
     where ${LISTED} and (v.visibility = 'public' or ${FOR_ME}${teasers ? " or subscribed" : ""}) and v.is_short = ? and ${await restrictedFilter()}
       and not exists (select 1 from not_interested n where n.user_id = ? and n.video_id = v.id)
       and not exists (select 1 from hidden_channels hc where hc.user_id = ? and hc.channel_id = v.channel_id)`,
    [me, me, me, shorts ? 1 : 0, me, me],
  );
  const list = rows.map((r) => ({
    ...toCard(r),
    subscribed: Boolean(r.subscribed),
    watched: Boolean(r.watched),
    category: r.category as string,
    tags: JSON.parse(r.tags as string) as string[],
  }));
  return withTests(list, viewerId, true);
}

function rank(list: Ranked[], seed: string, now: number) {
  const random = seeded(seed);
  return list
    .map((v) => {
      const days = Math.max(0, (now - v.publishedAt) / 86_400_000);
      const score =
        Math.log10(v.views + 10) +
        (v.subscribed ? 1.5 : 0) +
        Math.max(0, 2 - days / 30) -
        (v.progress != null && v.progress > 0.9 ? 2 : 0) +
        random() * 2.5;
      return { v, score };
    })
    .sort((a, b) => b.score - a.score)
    .map(({ v }) => v);
}

const candidateList = cache(candidates);

const CATEGORY_CHIPS: [string, (v: Ranked) => boolean][] = [
  ["Music", (v) => v.category === "Music"],
  ["Gaming", (v) => v.category === "Gaming"],
  ["Live", (v) => v.live === "live" || v.live === "ended"],
  ["News", (v) => v.category === "News & Politics"],
  ["Sports", (v) => v.category === "Sports"],
];
const CATEGORY = new Map(CATEGORY_CHIPS);

const CHIP_TAGS: Record<string, string[]> = {
  Space: ["nasa", "artemis", "moon", "mars", "orion", "space", "iss", "webb"],
  Mars: ["mars", "perseverance", "ingenuity", "rover"],
  Astronomy: ["astronomy", "webb", "jwst", "telescope"],
  Animation: ["animation", "cartoon"],
  Rockets: ["rocket launch", "sls", "slow motion", "core stage"],
  Earth: ["earth", "hurricane", "storm", "weather", "iss"],
  Aviation: ["aviation", "x-59", "supersonic", "flight test", "helicopter"],
  "Short films": ["short film", "open movie"],
};

export async function hasHistory(viewerId: string | null, viewerKey: string | null) {
  if (viewerId) {
    const { rows } = await run("select 1 from watch_history where user_id = ? limit 1", [viewerId]);
    if (rows.length) return true;
  }
  if (!viewerKey) return false;
  const { rows } = await run("select 1 from video_views where viewer = ? limit 1", [viewerKey]);
  return rows.length > 0;
}

export async function homeChips(viewerId: string | null, mixes: boolean) {
  const list = await candidateList(viewerId, false, true);
  const watched = list.filter((v) => v.watched);
  const count = (chip: string, from: Ranked[]) => from.filter((v) => v.tags.some((t) => CHIP_TAGS[chip].includes(t))).length;
  const topics = Object.keys(CHIP_TAGS)
    .map((chip) => ({ chip, mine: count(chip, watched), all: count(chip, list) }))
    .filter((t) => t.all > 0)
    .sort((a, b) => b.mine - a.mine || b.all - a.all)
    .slice(0, 6)
    .map((t) => t.chip);
  const categories = CATEGORY_CHIPS.filter(([, test]) => list.some(test)).map(([chip]) => chip);
  const live = categories.indexOf("Live");
  if (mixes) categories.splice(live >= 0 ? live + 1 : Math.min(2, categories.length), 0, "Mixes");
  return ["All", ...categories, ...topics, "Recently uploaded", ...(watched.length ? ["Watched"] : []), "New to you"];
}

export async function homeFeed(viewerId: string | null, chip: string, now: number) {
  const day = new Date(now).toISOString().slice(0, 10);
  let list = rank(await candidateList(viewerId, false, true), `${viewerId ?? "anon"}:${day}`, now);
  if (CHIP_TAGS[chip]) list = list.filter((v) => v.tags.some((t) => CHIP_TAGS[chip].includes(t)));
  const category = CATEGORY.get(chip);
  if (category) list = list.filter(category);
  if (chip === "Live") list.sort((a, b) => Number(b.live === "live") - Number(a.live === "live"));
  if (chip === "Recently uploaded") list = list.filter((v) => now - v.publishedAt < 30 * 86_400_000).sort((a, b) => b.publishedAt - a.publishedAt);
  if (chip === "Watched") list = list.filter((v) => v.watched);
  if (chip === "New to you") list = list.filter((v) => !v.watched && !v.subscribed);
  return list.map(strip);
}

export async function shortsShelf(viewerId: string | null, now: number) {
  const day = new Date(now).toISOString().slice(0, 10);
  return rank(await candidateList(viewerId, true), `shorts:${viewerId ?? "anon"}:${day}`, now).map(strip);
}

function strip(v: Ranked): { [K in keyof Required<VideoCard>]: VideoCard[K] } {
  return {
    id: v.id,
    title: v.title,
    duration: v.duration,
    isShort: v.isShort,
    thumbnail: v.thumbnail,
    views: v.views,
    publishedAt: v.publishedAt,
    channel: v.channel,
    collaborators: v.collaborators,
    progress: v.progress,
    live: v.live,
    watching: v.watching,
    premiereAt: v.premiereAt,
    liveAt: v.liveAt,
    reminded: v.reminded,
    membersOnly: v.membersOnly,
    membersFirst: v.membersFirst,
    paid: v.paid,
    kids: v.kids,
  };
}

export type RelatedFilter = "all" | "channel" | "related" | "recent" | "watched";

export async function relatedVideos(
  videoId: string,
  viewerId: string | null,
  { filter = "all", cursor = null, limit = 20 }: { filter?: RelatedFilter; cursor?: string | null; limit?: number } = {},
) {
  const { rows } = await run("select channel_id, category, tags from videos where id = ?", [videoId]);
  const base = rows[0];
  if (!base) return { items: [] as VideoCard[], next: null };
  const tags = new Set(JSON.parse(base.tags as string) as string[]);
  const overlap = (v: Ranked) => v.tags.filter((t) => tags.has(t)).length;
  const sameChannel = (v: Ranked) => v.channel.id === base.channel_id;
  let list = (await candidates(viewerId, false)).filter((v) => v.id !== videoId);
  if (filter === "channel") list = list.filter(sameChannel).sort((a, b) => b.publishedAt - a.publishedAt);
  else if (filter === "related") list = list.filter((v) => !sameChannel(v) && (overlap(v) > 0 || v.category === base.category)).sort((a, b) => overlap(b) - overlap(a) || b.views - a.views);
  else if (filter === "recent") list = list.sort((a, b) => b.publishedAt - a.publishedAt);
  else if (filter === "watched") list = list.filter((v) => v.watched);
  else {
    const random = seeded(`${videoId}:${viewerId ?? "anon"}`);
    list = list
      .map((v) => ({
        v,
        score:
          overlap(v) * 1.2 +
          (sameChannel(v) ? 1.5 : 0) +
          (v.category === base.category ? 0.5 : 0) +
          Math.log10(v.views + 10) * 0.5 -
          (v.progress != null && v.progress > 0.9 ? 2 : 0) +
          random() * 1.5,
      }))
      .sort((a, b) => b.score - a.score)
      .map(({ v }) => v);
  }
  const start = Math.max(0, Number(cursor) || 0);
  return { items: list.slice(start, start + limit).map(strip), next: start + limit < list.length ? String(start + limit) : null };
}

export async function nextUp(videoId: string, viewerId: string | null) {
  const { items } = await relatedVideos(videoId, viewerId, { limit: 10 });
  const playable = items.filter((v) => v.live !== "live" && !v.paid && v.liveAt == null && !(v.premiereAt && v.premiereAt > Date.now()));
  return playable.find((v) => (v.progress ?? 0) < 0.9) ?? playable[0] ?? null;
}
