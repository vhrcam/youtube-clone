import Link from "next/link";
import { useEffect, useEffectEvent, useRef } from "react";
import Avatar from "@/components/Avatar";
import { countElement, openedFrom } from "@/components/player/tracking";
import { creditLine } from "@/lib/credits";
import type { ShownCard } from "@/lib/endscreens";
import { formatDuration, formatSubscribers } from "@/lib/format";

const small = "block truncate text-xs leading-[18px] text-muted";

function Card({ videoId, card: { id, video, playlist, channel, message }, owner }: { videoId: string; card: ShownCard; owner: string }) {
  const media = video ?? playlist;
  const shown = useEffectEvent(() => countElement(videoId, `card:${id}`, false));
  const link = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      shown();
    });
    seen.observe(link.current!);
    return () => seen.disconnect();
  }, []);
  return (
    <Link
      ref={link}
      href={channel ? `/@${channel.handle}` : video ? `/watch?v=${video.id}` : `/watch?v=${playlist!.firstVideo}&list=${playlist!.id}`}
      onClick={(e) => {
        countElement(videoId, `card:${id}`);
        if (media) openedFrom("card", video?.id ?? playlist!.firstVideo, e);
      }}
      className="flex h-16 gap-4"
    >
      <span className="relative flex w-28 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-black">
        {channel && <Avatar src={channel.avatar} name={channel.name} size={64} />}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {media?.thumbnail && <img src={media.thumbnail} alt="" className="size-full object-cover" />}
        {media && (
          <span className="absolute right-1 bottom-1 rounded bg-black/60 px-1 text-xs leading-[18px] font-medium text-white">
            {video ? formatDuration(video.duration) : `${playlist!.count} videos`}
          </span>
        )}
      </span>
      <span className="min-w-0">
        <span translate="no" className={`font-medium ${media && message ? "line-clamp-1" : "line-clamp-2"}`}>{channel?.name ?? media!.title}</span>
        {media && <span className={small}>by {video ? creditLine(video) : owner}</span>}
        {(channel || message) && <span className={small}>{message || formatSubscribers(channel!.subscribers)}</span>}
      </span>
    </Link>
  );
}

export default function InfoCards({ videoId, cards, owner }: { videoId: string; cards: ShownCard[]; owner: string }) {
  return (
    <div className="mt-4 space-y-3">
      {cards.map((card) => (
        <Card key={card.id} videoId={videoId} card={card} owner={owner} />
      ))}
    </div>
  );
}
