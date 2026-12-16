import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Shelf from "@/components/channel/Shelf";
import { Icon } from "@/components/icons";
import Unavailable from "@/components/Unavailable";
import PlaylistCard from "@/components/video/PlaylistCard";
import Thumbnail from "@/components/video/Thumbnail";
import VideoCard, { ShortsCard } from "@/components/video/VideoCard";
import { channelVideos } from "@/lib/channels";
import { channelPlaylists } from "@/lib/playlists";
import { formatAgo, formatViews } from "@/lib/format";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";
import EmptyChannel from "@/components/channel/EmptyChannel";
import { channelFromParam } from "./data";

export async function generateMetadata({ params }: PageProps<"/[handle]">): Promise<Metadata> {
  const channel = await channelFromParam((await params).handle);
  return { title: channel?.name ?? "This page isn't available" };
}

async function Home({ params }: { params: PageProps<"/[handle]">["params"] }) {
  const channel = await channelFromParam((await params).handle);
  if (!channel) return <Unavailable />;
  const [me, now] = await Promise.all([viewer(), requestTime()]);
  const viewerId = me?.id ?? null;
  const [latest, popular, shorts, streams, playlists] = await Promise.all([
    channelVideos(channel.id, { viewerId, live: false, limit: 12 }),
    channelVideos(channel.id, { viewerId, live: false, sort: "popular", limit: 12 }),
    channelVideos(channel.id, { viewerId, shorts: true, limit: 12 }),
    channelVideos(channel.id, { viewerId, live: true, limit: 12 }),
    channelPlaylists(channel.id, viewerId),
  ]);
  if (!latest.length && !shorts.length && !streams.length) return <EmptyChannel own={me?.id === channel.userId} />;
  const signedIn = Boolean(me);
  const featured = popular[0];
  return (
    <div>
      {featured && (
        <section className="flex gap-6 border-b border-divider py-6">
          <Link href={`/watch?v=${featured.id}`} className="w-[424px] max-w-[45%] shrink-0">
            <Thumbnail src={featured.thumbnail} duration={featured.duration} progress={featured.progress} />
          </Link>
          <div className="min-w-0 max-w-[600px]">
            <Link href={`/watch?v=${featured.id}`}>
              <h2 className="line-clamp-2 text-lg leading-[26px]">{featured.title}</h2>
            </Link>
            <p className="mt-2 text-xs leading-[18px] text-muted">
              {formatViews(featured.views)} • {formatAgo(featured.publishedAt, now)}
            </p>
          </div>
        </section>
      )}
      {latest.length > 0 && (
        <Shelf
          title="Videos"
          playAll={`/watch?v=${latest[0].id}`}
          items={latest.map((v) => (
            <VideoCard key={v.id} video={v} now={now} signedIn={signedIn} showChannel={false} />
          ))}
        />
      )}
      {shorts.length > 0 && (
        <Shelf
          title="Shorts"
          icon={<Icon name="shorts" className="text-[#ff0033]" />}
          itemClass="w-[203px]"
          items={shorts.map((v) => (
            <ShortsCard key={v.id} video={v} signedIn={signedIn} />
          ))}
        />
      )}
      {streams.length > 0 && (
        <Shelf
          title={streams.some((v) => v.live === "live") ? "Live now" : "Past live streams"}
          items={streams.map((v) => (
            <VideoCard key={v.id} video={v} now={now} signedIn={signedIn} showChannel={false} />
          ))}
        />
      )}
      {playlists.length > 0 && (
        <Shelf
          title="Created playlists"
          items={playlists.map((p) => (
            <PlaylistCard key={p.id} playlist={p} />
          ))}
        />
      )}
      {popular.length > 1 && (
        <Shelf
          title="Popular videos"
          items={popular.map((v) => (
            <VideoCard key={v.id} video={v} now={now} signedIn={signedIn} showChannel={false} />
          ))}
        />
      )}
    </div>
  );
}

export default function ChannelHome({ params }: PageProps<"/[handle]">) {
  return (
    <Suspense>
      <Home params={params} />
    </Suspense>
  );
}
