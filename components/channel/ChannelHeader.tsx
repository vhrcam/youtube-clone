import Link from "next/link";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import type { Channel } from "@/lib/channels";
import { formatCount, formatDate, formatSubscribers } from "@/lib/format";
import type { Notify } from "@/lib/subscriptions";
import AboutDialog, { type About } from "./AboutDialog";
import ChannelSubscribe from "./ChannelSubscribe";
import JoinButton from "./JoinButton";

const host = (url: string) => {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
};

export const videoCountLabel = (n: number) => (n === 1 ? "1 video" : `${formatCount(n)} videos`);

export default function ChannelHeader({
  channel,
  own,
  notify,
  signedIn,
  join = null,
}: {
  channel: Channel;
  own: boolean;
  notify: Notify | null;
  signedIn: boolean;
  join?: { member: boolean } | null;
}) {
  const about: About = {
    id: channel.id,
    name: channel.name,
    handle: channel.handle,
    description: channel.description,
    links: channel.links,
    subscribers: formatSubscribers(channel.subscriberCount),
    videos: videoCountLabel(channel.videoCount),
    views: `${channel.viewCount.toLocaleString("en-US")} views`,
    joined: `Joined ${formatDate(channel.createdAt)}`,
    country: channel.country,
  };
  const firstLine = channel.description.split("\n").find((l) => l.trim()) ?? "";
  return (
    <header>
      {channel.banner && (
        <div className="mt-4 aspect-[6.2/1] overflow-hidden rounded-2xl bg-skeleton">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={channel.banner} alt="" className="size-full object-cover" />
        </div>
      )}
      <div className="mt-4 flex items-center gap-4">
        <Avatar src={channel.avatar} name={channel.name} size={160} className="max-sm:size-20! max-sm:self-start" />
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-2 text-4xl leading-[50px] font-bold max-sm:text-2xl max-sm:leading-8">
            <span className="truncate">{channel.name}</span>
            {channel.verified && <Icon name="verified" size={20} className="shrink-0 text-muted" />}
          </h1>
          <p className="mt-1 text-sm leading-5 text-muted">
            <span className="font-medium text-text">@{channel.handle}</span> • {formatSubscribers(channel.subscriberCount)} • {videoCountLabel(channel.videoCount)}
          </p>
          {firstLine ? (
            <AboutDialog about={about} className="mt-2 flex w-full max-w-[680px] text-left text-sm leading-5 text-muted">
              <span className="min-w-0 overflow-hidden whitespace-nowrap">{firstLine}</span>
              <span className="shrink-0 font-medium text-text">...more</span>
            </AboutDialog>
          ) : (
            <AboutDialog about={about} className="mt-2 text-sm leading-5 text-muted">
              More about this channel <span className="font-medium text-text">...more</span>
            </AboutDialog>
          )}
          {channel.links.length > 0 && (
            <p className="mt-1 text-sm leading-5">
              <a href={channel.links[0].url} target="_blank" rel="noreferrer" className="font-medium text-blue">
                {host(channel.links[0].url)}
              </a>
              {channel.links.length > 1 && (
                <AboutDialog about={about} className="ml-1 font-medium text-text">
                  and {channel.links.length - 1} more link{channel.links.length > 2 ? "s" : ""}
                </AboutDialog>
              )}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            {own ? (
              <>
                <Link href="/studio/customization" className="flex h-9 shrink-0 items-center rounded-full bg-chip px-4 text-sm font-medium whitespace-nowrap hover:bg-chip-hover">
                  Customize channel
                </Link>
                <Link href="/studio/content" className="flex h-9 shrink-0 items-center rounded-full bg-chip px-4 text-sm font-medium whitespace-nowrap hover:bg-chip-hover">
                  Manage videos
                </Link>
              </>
            ) : (
              <>
                <ChannelSubscribe channel={{ id: channel.id, name: channel.name }} initial={notify} signedIn={signedIn} size="lg" avatar={channel.avatar} detail={formatSubscribers(channel.subscriberCount)} />
                {join && <JoinButton channel={{ id: channel.id, name: channel.name }} signedIn={signedIn} member={join.member} size="lg" />}
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
