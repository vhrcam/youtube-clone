import "server-only";
import { run } from "./db";
import { canWatchMembersOnly } from "./memberships";
import { viewer } from "./session";

export async function streamAccess(id: string, media = false) {
  const { rows } = await run("select v.visibility, v.thumb, c.user_id from videos v join channels c on c.id = v.channel_id where v.id = ?", [id]);
  const r = rows[0];
  if (!r) return null;
  const thumb = r.thumb as string;
  if (r.visibility === "members" && media) return (await canWatchMembersOnly(id, (await viewer())?.id)) ? { thumb, private: true } : null;
  if (r.visibility !== "private") return { thumb, private: false };
  const me = await viewer();
  return me?.id === r.user_id ? { thumb, private: true } : null;
}
