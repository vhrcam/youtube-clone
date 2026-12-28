"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { toast } from "@/components/Toast";
import { ChannelName } from "@/components/video/VideoCard";
import Thumbnail from "@/components/video/Thumbnail";
import { Stats } from "@/components/video/VideoStats";
import { deleteClip } from "@/lib/actions/clips";
import type { Clip } from "@/lib/clips";
import { formatAgoShort } from "@/lib/format";

export default function ClipCard({ clip, now }: { clip: Clip; now: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  const href = `/clip/${clip.id}`;

  const share = async () => {
    close();
    await navigator.clipboard.writeText(`${location.origin}${href}`).catch(() => {});
    toast("Link copied to clipboard");
  };
  const remove = async () => {
    close();
    await deleteClip(clip.id);
    toast("Clip deleted");
    router.refresh();
  };

  return (
    <div className="relative min-w-0">
      <Link href={href} className="block">
        <Thumbnail src={clip.video.thumbnail} duration={clip.end - clip.start} progress={null} />
      </Link>
      <div className="mt-3 flex">
        <Link href={`/@${clip.video.channel.handle}`} className="mr-3 shrink-0" aria-label={clip.video.channel.name}>
          <Avatar src={clip.video.channel.avatar} name={clip.video.channel.name} size={36} />
        </Link>
        <div className="min-w-0 flex-1 pr-6">
          <Link href={href} title={clip.title}>
            <h3 translate="no" className="line-clamp-2 text-base leading-[22px] font-medium">{clip.title}</h3>
          </Link>
          <div className="mt-1 text-sm leading-5 text-muted">
            <ChannelName channel={clip.video.channel} />
            <Stats views={clip.views} ago={formatAgoShort(clip.createdAt, now)} />
          </div>
        </div>
        <div ref={ref} data-open={open || undefined} className="relative -mt-1.5 -mr-2.5">
          <button aria-label="Action menu" onClick={() => setOpen((o) => !o)} className="flex size-10 items-center justify-center rounded-full hover:bg-chip">
            <Icon name="more" />
          </button>
          {open && (
            <MenuPanel className="top-10 right-0 w-[220px]">
              <MenuItem icon={<Icon name="share" />} onClick={share}>
                Share
              </MenuItem>
              <MenuItem icon={<Icon name="trash" />} onClick={remove}>
                Delete
              </MenuItem>
            </MenuPanel>
          )}
        </div>
      </div>
    </div>
  );
}
