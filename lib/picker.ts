import "server-only";
import { run } from "./db";
import { videoIdFrom } from "./links";
import { searchVideos } from "./search";
import { CARD_COLUMNS, getVideo, toCard, type VideoCard } from "./videos";

export type PickerVideo = { id: string; title: string; thumbnail: string; duration: number; views: number; channel: string };

const pick = (v: VideoCard): PickerVideo => ({ id: v.id, title: v.title, thumbnail: v.thumbnail, duration: v.duration, views: v.views, channel: v.channel.name });

export async function pickerSearch(q: string, userId: string) {
  const { videos, shorts } = await searchVideos(q, userId, {}, Date.now());
  return [...videos, ...shorts].slice(0, 60).map(pick);
}

export async function pickerLink(link: string, userId: string) {
  const id = videoIdFrom(link);
  const video = id ? await getVideo(id, userId) : null;
  return video?.status === "ready" ? [pick(video)] : [];
}

export async function pickerUploads(channelId: string) {
  const { rows } = await run(
    `select ${CARD_COLUMNS}, null reminder, null position from videos v join channels c on c.id = v.channel_id
     where v.channel_id = ? and v.status = 'ready' order by v.created_at desc limit 200`,
    [channelId],
  );
  return rows.map((r) => pick(toCard(r)));
}
