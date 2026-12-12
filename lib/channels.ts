import "server-only";
import { run } from "./db";
import { mediaUrl } from "./media";
import { PUBLIC } from "./videos";

export type Channel = {
  id: string;
  handle: string;
  name: string;
  avatar: string | null;
  banner: string | null;
  description: string;
  subscriberCount: number;
  videoCount: number;
  viewCount: number;
  verified: boolean;
  links: { title: string; url: string }[];
  country: string | null;
  createdAt: number;
  userId: string;
};

async function load(where: string, value: string): Promise<Channel | null> {
  const { rows } = await run(
    `select c.*,
       (select count(*) from videos v where v.channel_id = c.id and ${PUBLIC}) video_count,
       (select coalesce(sum(v.views), 0) from videos v where v.channel_id = c.id and ${PUBLIC}) view_count
     from channels c where ${where}`,
    [value],
  );
  const r = rows[0];
  if (!r) return null;
  return {
    id: r.id as string,
    handle: r.handle as string,
    name: r.name as string,
    avatar: mediaUrl(r.avatar_id as string | null),
    banner: mediaUrl(r.banner_id as string | null),
    description: r.description as string,
    subscriberCount: Number(r.subscriber_count),
    videoCount: Number(r.video_count),
    viewCount: Number(r.view_count),
    verified: Boolean(r.verified),
    links: JSON.parse(r.links as string),
    country: (r.country as string | null) ?? null,
    createdAt: Number(r.created_at),
    userId: r.user_id as string,
  };
}

export const getChannel = (id: string) => load("c.id = ?", id);
export const getChannelByHandle = (handle: string) => load("c.handle = ? collate nocase", handle.replace(/^@/, ""));
export const getChannelByUser = (userId: string) => load("c.user_id = ?", userId);
