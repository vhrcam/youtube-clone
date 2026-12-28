import Avatar from "@/components/Avatar";
import { ShareIcon } from "@/components/watch/icons";

export type EmbedChannel = { name: string; handle: string; avatar: string | null };

export default function EmbedTitle({ id, title, channel, onShare }: { id: string; title: string; channel: EmbedChannel; onShare?: () => void }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-30 h-[70px] bg-gradient-to-b from-black/80 via-black/60 to-transparent">
      {onShare && (
        <button aria-label="Share" className="pointer-events-auto absolute top-2 right-3 grid size-12 place-items-center rounded-full hover:bg-white/10" onClick={onShare}>
          <ShareIcon className="size-6" />
        </button>
      )}
      <div className={`pointer-events-auto absolute top-0 left-[18px] flex ${onShare ? "right-16" : "right-9"}`}>
        <a href={`/@${channel.handle}`} target="_blank" rel="noopener" aria-label={channel.name} className="mt-2 grid size-12 shrink-0 place-items-center rounded-full">
          <Avatar src={channel.avatar} name={channel.name} size={36} />
        </a>
        <div className="ml-3 min-w-0">
          <a href={`/watch?v=${id}`} target="_blank" rel="noopener" translate="no" className="block truncate pt-[5px] text-xl leading-7 font-bold">
            {title}
          </a>
          <a translate="no" href={`/@${channel.handle}`} target="_blank" rel="noopener" className="block truncate text-xs leading-[13px]">
            {channel.name}
          </a>
        </div>
      </div>
    </div>
  );
}
