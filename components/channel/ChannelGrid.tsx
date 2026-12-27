import Chips from "@/components/home/Chips";
import Unavailable from "@/components/Unavailable";
import VideoCard, { ShortsCard } from "@/components/video/VideoCard";
import { channelVideos, type ChannelSort } from "@/lib/channels";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";
import { channelFromParam } from "@/app/(main)/[handle]/data";

const SORTS = ["Latest", "Popular", "Oldest"];

export default async function ChannelGrid({ handle, sortParam, kind }: { handle: string; sortParam: unknown; kind: "videos" | "shorts" | "live" }) {
  const channel = await channelFromParam(handle);
  if (!channel) return <Unavailable />;
  const [me, now] = await Promise.all([viewer(), requestTime()]);
  const active = typeof sortParam === "string" && SORTS.includes(sortParam) ? sortParam : "Latest";
  const shorts = kind === "shorts";
  const videos = await channelVideos(channel.id, { shorts, live: shorts ? undefined : kind === "live", sort: active.toLowerCase() as ChannelSort, viewerId: me?.id ?? null, collabs: true });
  const signedIn = Boolean(me);
  return (
    <div className="pt-4">
      <Chips chips={SORTS} active={active} param="sort" />
      <div className={`mt-6 grid ${shorts ? "grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-x-1 gap-y-6" : "grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-x-4 gap-y-10"}`}>
        {videos.map((v) => (shorts ? <ShortsCard key={v.id} video={v} signedIn={signedIn} /> : <VideoCard key={v.id} video={v} now={now} signedIn={signedIn} showChannel={false} />))}
      </div>
    </div>
  );
}
