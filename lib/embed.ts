import type { EmbedResult } from "@/components/player/embed";
import { premiereState } from "@/components/video/premiere";
import { channelsOf } from "./access";
import { getChannel } from "./channels";
import { removedBy } from "./copyright";
import { creditLine } from "./credits";
import { run } from "./db";
import { getPlaylist, playlistEntries } from "./playlists";
import { hasReminder } from "./premieres";
import { requestTime } from "./time";
import { getVideo, PUBLIC } from "./videos";
import { isPrivate, mostReplayed } from "./watch";

const MAX = 200;

export async function getEmbed(id: string, userId: string | null): Promise<EmbedResult> {
  if (!/^[\w-]{11}$/.test(id)) return { id, error: 2, screen: "embedGone" };
  const video = await getVideo(id, userId);
  const live = video?.live === "live";
  const claimedBy = !video || video.visibility === "private" ? await removedBy(id) : null;
  if (claimedBy) return { id, error: 100, screen: "embedCopyright", by: claimedBy };
  if (video ? video.visibility === "private" : await isPrivate(id)) return { id, error: 100, screen: "embedPrivate" };
  if (video?.blockedFor) return { id, error: 150, screen: "embedClaimed", by: video.blockedFor };
  if (!video || (video.status !== "ready" && !live && !video.replay && !video.waiting)) return { id, error: 100, screen: "embedGone" };
  if (video.ageRestricted) return { id, error: 150, screen: "embedAge" };
  if (video.locked) return { id, error: 150, screen: "embedMembers" };
  if (video.paid) return { id, error: 150, screen: "embedPaid" };
  if (!video.embeddable) return { id, error: 150, screen: "embedOff" };
  const now = await requestTime();
  const stream = video.waiting || video.liveAt != null;
  const premiere = stream ? "upcoming" : premiereState(video, now);
  const [info, reminder, heat] = await Promise.all([
    getChannel(video.channel.id),
    premiere && userId && !(await channelsOf(userId)).has(video.channel.id) ? hasReminder(userId, id) : null,
    live || premiere || video.isShort ? null : mostReplayed(id, video.views),
  ]);

  return {
    id,
    channel: { name: video.channel.name, handle: video.channel.handle, avatar: info?.avatar ?? video.channel.avatar },
    video: {
      id,
      title: video.title,
      hls: video.hls,
      duration: video.duration,
      paidPromotion: video.paidPromotion,
      poster: video.thumbnail,
      channel: { name: creditLine(video), handle: video.channel.handle },
      storyboard: video.storyboard,
      captions: video.captions,
      audioLang: video.audioLang,
      chapters: video.chapters,
      heat,
      start: 0,
      live: live || undefined,
      dvr: video.dvr,
      latency: video.latency,
      watching: video.watching,
      next: null,
      premiere: stream ? { at: video.liveAt ?? null, reminder, stream } : premiere ? { at: video.premiereAt!, reminder } : undefined,
    },
  };
}

export async function getEmbedList(list: string, type: string) {
  if (type === "user_uploads") {
    const { rows } = await run(
      `select v.id from videos v join channels c on c.id = v.channel_id where c.handle = ? collate nocase and ${PUBLIC} order by v.published_at desc limit ?`,
      [list.replace(/^@/, ""), MAX],
    );
    return rows.map((r) => r.id as string);
  }
  const playlist = await getPlaylist(list, null);
  return playlist ? (await playlistEntries(playlist, null, MAX)).map((v) => v.id) : [];
}
