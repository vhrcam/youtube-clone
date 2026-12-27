import "server-only";
import { channelsOf, sharedWith } from "./access";
import { mayPreview } from "./collabs";
import { run } from "./db";
import { canWatchMembersOnly } from "./memberships";
import { viewer } from "./session";

export async function streamAccess(id: string, media = false) {
  const { rows } = await run("select visibility, thumb, channel_id from videos where id = ?", [id]);
  const r = rows[0];
  if (!r) return null;
  const thumb = r.thumb as string;
  if (r.visibility !== "private" && !(r.visibility === "members" && media)) return { thumb, private: false };
  const me = await viewer();
  const open = r.visibility === "members" ? await canWatchMembersOnly(id, me?.id) : (await channelsOf(me?.id)).has(r.channel_id as string) || (await sharedWith(id, me?.id));
  return open || (me?.channel && (await mayPreview(id, me.channel.id))) ? { thumb, private: true } : null;
}
