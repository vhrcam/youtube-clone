import "server-only";
import { randomBytes } from "node:crypto";
import { channelsOf } from "./access";
import { run } from "./db";
import { mediaUrl } from "./media";
import type { ChannelRef } from "./session";
import { CARD_COLUMNS, progressColumn, PUBLIC, toCard, type VideoCard } from "./videos";

type Row = Record<string, unknown>;

export type Clip = {
  id: string;
  title: string;
  start: number;
  end: number;
  views: number;
  createdAt: number;
  author: ChannelRef;
  video: VideoCard;
};

export const MIN_CLIP = 5;
export const MAX_CLIP = 60;

export const clipId = () => `Ugkx${randomBytes(24).toString("base64url")}`;

const select = (viewerId: string | null | undefined) =>
  `select k.id clip_id, k.title clip_title, k.start_ms, k.end_ms, k.views clip_views, k.created_at clip_created,
     a.id author_id, a.handle author_handle, a.name author_name, a.avatar_id author_avatar, a.verified author_verified,
     ${CARD_COLUMNS}, ${progressColumn(viewerId)} position
   from clips k join channels a on a.id = k.channel_id
   join videos v on v.id = k.video_id join channels c on c.id = v.channel_id`;

const SEEN = "(v.visibility != 'private' or v.channel_id in (select value from json_each(?)))";
const seenChannels = async (viewerId: string | null | undefined) => JSON.stringify([...(await channelsOf(viewerId))]);

function toClip(r: Row): Clip {
  return {
    id: r.clip_id as string,
    title: r.clip_title as string,
    start: Number(r.start_ms) / 1000,
    end: Number(r.end_ms) / 1000,
    views: Number(r.clip_views),
    createdAt: Number(r.clip_created),
    author: {
      id: r.author_id as string,
      handle: r.author_handle as string,
      name: r.author_name as string,
      avatar: mediaUrl(r.author_avatar as string | null),
      verified: Boolean(r.author_verified),
    },
    video: toCard(r),
  };
}

export async function getClip(id: string, viewerId?: string | null) {
  const { rows } = await run(
    `${select(viewerId)} where k.id = ? and v.status = 'ready' and ${SEEN}`,
    [id, await seenChannels(viewerId)],
  );
  return rows[0] ? toClip(rows[0]) : null;
}

export async function channelClips(channelId: string, viewerId?: string | null) {
  const { rows } = await run(
    `${select(viewerId)} where k.channel_id = ? and v.status = 'ready' and ${SEEN} order by k.created_at desc`,
    [channelId, await seenChannels(viewerId)],
  );
  return rows.map(toClip);
}

export async function topClips(channelId: string) {
  const { rows } = await run(`${select(null)} where v.channel_id = ? and ${PUBLIC} order by k.views desc, k.created_at desc limit 12`, [channelId]);
  return rows.map(toClip);
}

export async function clipCount(channelId: string) {
  const { rows } = await run("select count(*) n from clips where channel_id = ?", [channelId]);
  return Number(rows[0].n);
}
