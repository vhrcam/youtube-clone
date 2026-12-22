import type { Metadata } from "next";
import { Suspense } from "react";
import Logo from "@/components/Logo";
import EmbedPlayer from "@/components/player/EmbedPlayer";
import { premiereState } from "@/components/video/premiere";
import { getChannel } from "@/lib/channels";
import { parseChapters } from "@/lib/chapters";
import { hasReminder } from "@/lib/premieres";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";
import { getVideo } from "@/lib/videos";
import { mostReplayed } from "@/lib/watch";

export async function generateMetadata({ params }: PageProps<"/embed/[id]">): Promise<Metadata> {
  const video = await getVideo((await params).id);
  return { title: video?.status === "ready" ? video.title : "YouTube" };
}

const flag = (v: unknown) => v === "1" || v === "true";

function Unavailable({ id, reason = "This video is unavailable" }: { id: string; reason?: string }) {
  return (
    <div className="fixed inset-0 flex items-center bg-[#0f0f0f] px-[12%] text-white">
      <div>
        <Logo className="h-10 w-[186px] text-white" />
        <h1 className="mt-4 text-2xl leading-8 font-bold">Video unavailable</h1>
        <p className="mt-4 text-sm leading-5 text-white/70">{reason}</p>
        <a href={`/watch?v=${id}`} target="_blank" rel="noopener" className="mt-6 inline-flex h-9 items-center rounded-full bg-white px-4 text-sm font-medium text-[#0f0f0f]">
          Watch video on YouTube
        </a>
      </div>
    </div>
  );
}

async function Embed({ params, searchParams }: PageProps<"/embed/[id]">) {
  const [{ id }, query, me] = await Promise.all([params, searchParams, viewer()]);
  const video = await getVideo(id, me?.id);
  const live = video?.live === "live";
  if (!video || video.locked || (video.status !== "ready" && !live && !video.replay && !video.waiting)) return <Unavailable id={id} />;
  if (!video.embeddable) return <Unavailable id={id} reason="Playback on other websites has been disabled by the video owner." />;
  const now = await requestTime();
  const stream = video.waiting || video.liveAt != null;
  const premiere = stream ? "upcoming" : premiereState(video, now);
  const [info, reminder, heat] = await Promise.all([
    getChannel(video.channel.id),
    premiere && me && me.id !== video.ownerId ? hasReminder(me.id, video.id) : null,
    live || premiere || video.isShort ? null : mostReplayed(video.id, video.views),
  ]);
  const start = Math.max(0, Math.floor(Number(query.start) || 0));

  return (
    <EmbedPlayer
      video={{
        id: video.id,
        title: video.title,
        hls: video.hls,
        duration: video.duration,
        paidPromotion: video.paidPromotion,
        poster: video.thumbnail,
        channel: { name: video.channel.name, handle: video.channel.handle },
        storyboard: video.storyboard,
        captions: video.captions,
        chapters: parseChapters(video.description, video.duration),
        heat,
        start: start < video.duration - 1 ? start : 0,
        live: live || undefined,
        dvr: video.dvr,
        latency: video.latency,
        watching: video.watching,
        next: null,
        premiere: stream ? { at: video.liveAt ?? null, reminder, stream } : premiere ? { at: video.premiereAt!, reminder } : undefined,
      }}
      channel={{ name: video.channel.name, handle: video.channel.handle, avatar: info?.avatar ?? video.channel.avatar }}
      autoplay={flag(query.autoplay)}
      muted={flag(query.mute)}
      controls={query.controls !== "0"}
      loop={flag(query.loop)}
      privacy={flag(query.privacy)}
    />
  );
}

export default function EmbedPage(props: PageProps<"/embed/[id]">) {
  return (
    <Suspense fallback={<div className="fixed inset-0 bg-black" />}>
      <Embed {...props} />
    </Suspense>
  );
}
