import Link from "next/link";
import Avatar from "@/components/Avatar";
import SubscribeButton from "@/components/channel/SubscribeButton";
import { Icon } from "@/components/icons";
import { formatSubscribers } from "@/lib/format";
import type { ChannelResult as Result } from "@/lib/search";
import type { Notify } from "@/lib/subscriptions";

export default function ChannelResult({ channel, notify, signedIn, own }: { channel: Result; notify: Notify | null; signedIn: boolean; own: boolean }) {
  return (
    <div className="flex items-center gap-4 max-sm:flex-wrap">
      <Link href={`/@${channel.handle}`} tabIndex={-1} aria-hidden className="flex w-[360px] max-w-[45%] shrink-0 justify-center max-sm:w-20">
        <Avatar src={channel.avatar} name={channel.name} size={136} className="max-sm:size-20!" />
      </Link>
      <Link href={`/@${channel.handle}`} className="min-w-0 flex-1 max-sm:basis-[calc(100%-96px)]">
        <h3 className="flex items-center gap-1 text-lg leading-[26px]">
          <span translate="no" className="truncate">{channel.name}</span>
          {channel.verified && <Icon name="verified" size={14} className="shrink-0 text-muted" />}
        </h3>
        <p className="text-xs leading-[18px] text-muted">
          <span translate="no">@{channel.handle}</span> • {formatSubscribers(channel.subscriberCount)}
        </p>
        {channel.description && <p translate="no" className="mt-1 line-clamp-2 text-xs leading-[18px] text-muted">{channel.description}</p>}
      </Link>
      {!own && (
        <div className="shrink-0 max-sm:ml-24">
          <SubscribeButton channel={{ id: channel.id, name: channel.name }} initial={notify} signedIn={signedIn} />
        </div>
      )}
    </div>
  );
}
