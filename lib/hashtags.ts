import "server-only";
import { run } from "./db";
import { restrictedFilter } from "./restricted";
import { CARD_COLUMNS, progressColumn, PUBLIC, toCard } from "./videos";

const normalize = (tag: string) => tag.toLowerCase().replace(/[^\p{L}\p{N}_]+/gu, "");

export async function hashtagVideos(raw: string, viewerId: string | null, shorts: boolean) {
  const tag = normalize(raw);
  if (!tag) return { tag, videos: [], videoCount: 0, channelCount: 0 };
  const { rows } = await run(
    `select ${CARD_COLUMNS}, ${progressColumn(viewerId)} position, v.description, v.tags, v.is_short
     from videos v join channels c on c.id = v.channel_id
     where ${PUBLIC} and ${await restrictedFilter()}
       and (lower(v.description) like ? or exists (select 1 from json_each(v.tags) t where replace(lower(t.value), ' ', '') = ?))
     order by v.published_at desc`,
    [`%#${tag}%`, tag],
  );
  const pattern = new RegExp(`#${tag}(?![\\p{L}\\p{N}_])`, "iu");
  const matches = rows.filter((r) => pattern.test(r.description as string) || (JSON.parse(r.tags as string) as string[]).some((t) => normalize(t) === tag));
  return {
    tag,
    videos: matches.filter((r) => Boolean(r.is_short) === shorts).map(toCard),
    videoCount: matches.length,
    channelCount: new Set(matches.map((r) => r.channel_id)).size,
  };
}
