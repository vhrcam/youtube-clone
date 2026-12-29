import "server-only";
import { channelsOf, sharedWith } from "./access";
import { mayPreview } from "./collabs";
import { run } from "./db";
import { canWatchMembersOnly } from "./memberships";
import { mayPlayMovie } from "./movies";
import { viewer } from "./session";

export async function streamAccess(id: string, media = false) {
  const { rows } = await run("select visibility, thumb, channel_id, age_restricted, exists (select 1 from movies m where m.video_id = videos.id and (m.rent is not null or m.buy is not null)) paid from videos where id = ?", [id]);
  const r = rows[0];
  if (!r) return null;
  const thumb = r.thumb as string;
  const locked = r.visibility === "private" || (r.visibility === "members" && media);
  const adultsOnly = media && Boolean(r.age_restricted);
  const paid = media && Boolean(r.paid);
  if (!locked && !adultsOnly && !paid) return { thumb, private: false };
  const me = await viewer();
  if (paid && !(await mayPlayMovie(id, me?.id, r.channel_id as string))) return null;
  const team = (await channelsOf(me?.id)).has(r.channel_id as string);
  if (adultsOnly && !me?.adult && !team) return null;
  if (!locked) return { thumb, private: true };
  const open = r.visibility === "members" ? await canWatchMembersOnly(id, me?.id) : team || (await sharedWith(id, me?.id));
  if (open || (me?.channel && (await mayPreview(id, me.channel.id)))) return { thumb, private: true };
  const claimed = !media && me?.channel && (await run("select 1 from removal_requests where video_id = ? and channel_id = ?", [id, me.channel.id])).rows[0];
  return claimed ? { thumb, private: true } : null;
}
