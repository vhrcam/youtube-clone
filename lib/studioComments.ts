import "server-only";
import type { InValue } from "@libsql/client";
import { type CommentFilters, TOPICS } from "./commentFilters";
import { COMMENTED, COMMUNITY, notHidden } from "./community";
import { placeholders, run } from "./db";
import { mediaUrl } from "./media";
import { memberBadges } from "./memberships";
import { firstVideo, playlistThumb } from "./playlists";
import type { ChannelRef } from "./session";
import { requestTime } from "./time";
import { thumbnailUrl } from "./videos";

export type Place = { title: string; image: string | null; href: string };

export type StudioComment = {
  id: string;
  text: string;
  author: ChannelRef;
  own: boolean;
  createdAt: number;
  edited: boolean;
  likes: number;
  replies: number;
  reaction: 1 | -1 | 0;
  hearted: boolean;
  pinned: boolean;
  held: boolean;
  spam: boolean;
  parent: { handle: string; text: string } | null;
  subscriber: boolean;
  badge: { url: string; label: string } | null;
  place: Place;
};

export type Mention = { id: string; kind: "comment" | "post" | "video"; text: string; author: ChannelRef; createdAt: number; place: Place };

type Me = { id: string; channelId: string };
type Row = Record<string, unknown>;

const PAGE = 20;
const HELD_FOR = 60 * 86_400_000;

const FROM = `from comments c join channels a on a.id = c.channel_id ${COMMENTED}`;
const ANSWER = `from comments r where r.channel_id = ${COMMUNITY} and r.status = 'published'
  and (r.parent_id = c.id or (r.parent_id = c.parent_id and r.created_at > c.created_at))`;
const NEWER = "select 1 from comments n where n.status = 'published' and n.channel_id != r.channel_id and n.created_at > r.created_at and n.parent_id in (c.id, r.id)";
const SUBSCRIBED = `exists (select 1 from subscriptions s join users u on u.id = s.user_id where s.user_id = a.user_id and s.channel_id = ${COMMUNITY} and u.private_subscriptions = 0)`;
const MEMBER = `exists (select 1 from memberships m where m.user_id = a.user_id and m.channel_id = ${COMMUNITY} and (m.cancelled_at is null or m.renews_at > unixepoch() * 1000))`;
const RELEVANT = "(c.likes + c.reply_count * 2 + 1.0) / ((unixepoch() * 1000 - c.created_at) / 86400000.0 + 2) desc";

const COMMENTS_ON = "coalesce(v.comments, p.comments, '') != 'off' and coalesce(v.made_for_kids, 0) = 0";

const RESPONSE = {
  unresponded: `not exists (select 1 ${ANSWER})`,
  responded: `exists (select 1 ${ANSWER})`,
  new: `exists (select 1 ${ANSWER} and exists (${NEWER}))`,
};
const TYPES = { videos: "v.is_short = 0", shorts: "v.is_short = 1", posts: "(p.id is not null and p.community_id is null)" };

const COMMON = new Set("the and for you your that this with was are but not have has from they his her its it's i'm just can will would about there what when how who why all any our out get got too very so is it in on of to my me we he do be at as or if no up an am by us go hi than then them were been into over more some only also here did does use used using make made see look".split(" "));

const stems = (text: string) => [
  ...new Set((text.toLowerCase().match(/[\p{L}\p{N}']{2,}|\p{Extended_Pictographic}/gu) ?? []).filter((w) => !COMMON.has(w)).map((w) => w.replace(/(?<=.{3})(ing|ed|ly|es|s|e)$/, ""))),
];

const byScore = (rows: { id: string; score: number }[]) => rows.filter((r) => r.score > 0).sort((a, b) => b.score - a.score).map((r) => r.id);

function rank(text: string, rows: Row[]) {
  const wanted = stems(text);
  const found = rows.map((r) => ({ id: r.id as string, words: stems(r.text as string) }));
  const has = (words: string[], w: string) => words.some((x) => x.startsWith(w));
  const weights = wanted.map((w) => [w, Math.log(1 + rows.length / (1 + found.filter((r) => has(r.words, w)).length))] as const);
  return byScore(found.map((r) => ({ id: r.id, score: weights.reduce((sum, [w, weight]) => sum + (has(r.words, w) ? weight : 0), 0) })));
}

const channelRef = (r: Row): ChannelRef => ({ id: r.channel_id as string, handle: r.handle as string, name: r.name as string, avatar: mediaUrl(r.avatar_id as string | null), verified: Boolean(r.verified) });

const PLACE = `v.id video_id, v.title, v.is_short, v.updated_at video_updated, p.id post_id, p.text post_text, p.image_id post_image,
  l.id list_id, l.title list_title, ${firstVideo("l.id")} first`;

const place = (r: Row, commentId?: string): Place =>
  r.video_id
    ? {
        title: r.title as string,
        image: thumbnailUrl(r.video_id as string, r.video_updated, "mqdefault"),
        href: r.is_short && !commentId ? `/shorts/${r.video_id}` : `/watch?v=${r.video_id}${commentId ? `&lc=${commentId}` : ""}`,
      }
    : r.list_id
      ? { title: r.list_title as string, image: playlistThumb(r.first), href: `/playlist?list=${r.list_id}${commentId ? `&lc=${commentId}` : ""}` }
      : { title: (r.post_text as string) || "Post", image: mediaUrl(r.post_image as string | null), href: `/post/${r.post_id}` };

async function hydrate(ids: string[], me: Me): Promise<StudioComment[]> {
  if (!ids.length) return [];
  const { rows } = await run(
    `select c.*, a.handle, a.name, a.avatar_id, a.verified, ${PLACE}, ${SUBSCRIBED} subscriber,
       (select value from comment_reactions where comment_id = c.id and user_id = ?) reaction,
       (select json_object('handle', pa.handle, 'text', pc.text) from comments pc join channels pa on pa.id = pc.channel_id where pc.id = c.parent_id) parent
     ${FROM} where c.id in (${placeholders(ids.length)})`,
    [me.id, ...ids],
  );
  const badges = await memberBadges(me.channelId, rows.map((r) => r.channel_id as string));
  const found = new Map(rows.map((r) => [r.id as string, r]));
  return ids.flatMap((id) => {
    const r = found.get(id);
    if (!r) return [];
    const badge = badges[r.channel_id as string];
    return {
      id,
      text: r.text as string,
      author: channelRef(r),
      own: r.channel_id === me.channelId,
      createdAt: Number(r.created_at),
      edited: r.edited_at != null,
      likes: Number(r.likes),
      replies: Number(r.reply_count),
      reaction: Number(r.reaction ?? 0) as StudioComment["reaction"],
      hearted: r.hearted_at != null,
      pinned: r.pinned_at != null,
      held: r.status === "held",
      spam: r.spam === 1,
      parent: r.parent ? (JSON.parse(r.parent as string) as StudioComment["parent"]) : null,
      subscriber: Boolean(r.subscriber),
      badge: badge ? { url: badge.url, label: badge.label } : null,
      place: place(r, id),
    };
  });
}

export async function studioComments(me: Me, f: CommentFilters, cursor: string | null = null) {
  const now = await requestTime();
  const start = Math.max(0, Number(cursor) || 0);
  const where = [`${COMMUNITY} = ?`, "c.status = ?", "a.hidden_at is null", COMMENTS_ON];
  const args: InValue[] = [me.channelId, f.status];
  const also = (sql: string, ...values: InValue[]) => {
    where.push(sql);
    args.push(...values);
  };
  if (f.video) also("c.video_id = ?", f.video);
  else also("c.channel_id != ?", me.channelId);
  if (f.status === "held") also(`c.created_at > ? and ${notHidden(COMMUNITY, "c.channel_id")}`, now - HELD_FOR);
  if (f.questions) also("c.text like '%?%'");
  if (f.response) also(RESPONSE[f.response]);
  if (f.types.length) also(`(${f.types.map((t) => TYPES[t]).join(" or ")})`);
  if (f.audience) also("a.subscriber_count >= ?", Number(f.audience));
  if (f.subscribers) also(SUBSCRIBED);
  if (f.members) also(MEMBER);
  const matched = `${FROM} where ${where.join(" and ")} order by c.spam is 1, ${f.sort === "newest" ? "c.created_at desc" : RELEVANT}`;

  let ids: string[];
  if (f.similar || f.search) {
    const { rows } = await run(`select c.id, c.text ${matched} limit 5000`, args);
    const topic = !f.similar && Object.hasOwn(TOPICS, f.search) ? TOPICS[f.search] : null;
    if (topic) ids = byScore(rows.map((r) => ({ id: r.id as string, score: (r.text as string).match(topic)?.length ?? 0 })));
    else if (f.similar) ids = rank(String((await run(`select c.text ${FROM} where c.id = ? and ${COMMUNITY} = ?`, [f.similar, me.channelId])).rows[0]?.text ?? ""), rows.filter((r) => r.id !== f.similar));
    else ids = rank(f.search, rows);
    ids = ids.slice(start, start + PAGE + 1);
  } else {
    const { rows } = await run(`select c.id ${matched} limit ? offset ?`, [...args, PAGE + 1, start]);
    ids = rows.map((r) => r.id as string);
  }
  return { items: await hydrate(ids.slice(0, PAGE), me), next: ids.length > PAGE ? String(start + PAGE) : null };
}

export async function studioComment(me: Me, id: string) {
  return (await hydrate([id], me))[0] ?? null;
}

export async function studioReplies(me: Me, commentId: string) {
  const { rows } = await run(`select c.id ${FROM} where c.parent_id = ? and ${COMMUNITY} = ? and c.status = 'published' order by c.created_at limit 200`, [commentId, me.channelId]);
  return hydrate(rows.map((r) => r.id as string), me);
}

export async function videoTitle(id: string, channelId: string) {
  const { rows } = await run("select title from videos where id = ? and channel_id = ?", [id, channelId]);
  return (rows[0]?.title as string | undefined) ?? null;
}

export async function channelMentions(channel: ChannelRef, cursor: string | null = null) {
  const start = Math.max(0, Number(cursor) || 0);
  const named = (text: string) => `lower(${text}) || ' ' glob '*@' || ?1 || '[^a-z0-9_-]*'`;
  const OPEN = "v.visibility = 'public' and v.status = 'ready'";
  const { rows } = await run(
    `select * from (
       select c.id, 'comment' kind, c.text, c.channel_id, c.created_at, c.video_id, c.post_id, c.playlist_id from comments c ${COMMENTED}
         where c.status = 'published' and ${named("c.text")} and (${OPEN} or l.visibility = 'public' or (p.status = 'published' and p.members_only = 0 and p.scheduled_at is null))
       union all select p.id, 'post', p.text, p.channel_id, p.created_at, null, p.id, null from posts p
         where p.status = 'published' and p.members_only = 0 and p.scheduled_at is null and ${named("p.text")}
       union all select v.id, 'video', v.title || char(10) || v.description, v.channel_id, v.published_at, v.id, null, null from videos v
         where ${OPEN} and v.published_at is not null and ${named("v.title || ' ' || v.description")}
     ) m where m.channel_id != ?2 order by m.created_at desc limit ?3 offset ?4`,
    [channel.handle.toLowerCase(), channel.id, PAGE + 1, start],
  );
  const shown = rows.slice(0, PAGE);
  const items = await Promise.all(
    shown.map(async (m): Promise<Mention | null> => {
      const { rows: found } = await run(
        `select a.id channel_id, a.handle, a.name, a.avatar_id, a.verified, ${PLACE} from channels a left join videos v on v.id = ? left join posts p on p.id = ? left join playlists l on l.id = ? where a.id = ? and a.hidden_at is null`,
        [m.video_id, m.post_id, m.playlist_id, m.channel_id],
      );
      const r = found[0];
      return r ? { id: m.id as string, kind: m.kind as Mention["kind"], text: m.text as string, author: channelRef(r), createdAt: Number(m.created_at), place: place(r, m.kind === "comment" ? (m.id as string) : undefined) } : null;
    }),
  );
  return { items: items.filter((m) => m !== null), next: rows.length > PAGE ? String(start + PAGE) : null };
}
