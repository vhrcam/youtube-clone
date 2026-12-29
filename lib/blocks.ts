import "server-only";
import { run } from "./db";
import { mediaUrl } from "./media";
import type { LiveQna } from "./qna";

type Person = { userId: string | null; channelId: string | null };
type Said = { author: { id: string } };

export type BlockedPerson = { id: string; handle: string; name: string; avatar: string | null };

export async function blockedPeople(userId: string): Promise<BlockedPerson[]> {
  const { rows } = await run("select c.id, c.handle, c.name, c.avatar_id from blocked_people b join channels c on c.id = b.channel_id where b.user_id = ? order by b.created_at desc", [userId]);
  return rows.map((r) => ({ id: r.id as string, handle: r.handle as string, name: r.name as string, avatar: mediaUrl(r.avatar_id as string | null) }));
}

export async function mutedFor({ userId, channelId }: Person) {
  if (!userId) return new Set<string>();
  const { rows } = await run("select channel_id id from blocked_people where user_id = ? union select c.id from blocked_people b join channels c on c.user_id = b.user_id where b.channel_id = ?", [userId, channelId]);
  return new Set(rows.map((r) => r.id as string));
}

export async function blockedBetween(userId: string, channelId: string) {
  const { rows } = await run(
    `select 1 from blocked_people b where (b.user_id = ? and b.channel_id = ?)
       or (b.user_id = (select user_id from channels where id = ?) and b.channel_id in (select id from channels where user_id = ?)) limit 1`,
    [userId, channelId, channelId, userId],
  );
  return rows.length > 0;
}

export const heard = <T extends Said>(muted: Set<string>, list: T[]) => (muted.size ? list.filter((m) => !muted.has(m.author.id)) : list);

export function heardEvent(muted: Set<string>, event: string, data: unknown) {
  if (!muted.size || !data) return data;
  if (event === "chat") return muted.has((data as Said).author.id) ? undefined : data;
  if (event === "pinned") return muted.has((data as Said).author.id) ? null : data;
  if (event === "qna") {
    const qna = data as LiveQna;
    return qna.question && muted.has(qna.question.author.id) ? { ...qna, question: null } : qna;
  }
  return data;
}
