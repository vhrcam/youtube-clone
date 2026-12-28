import Link from "next/link";
import Thumbnail from "@/components/video/Thumbnail";
import { Stats } from "@/components/video/VideoStats";
import type { Clip } from "@/lib/clips";
import { formatAgoShort } from "@/lib/format";

export default function ClipTile({ clip, now }: { clip: Clip; now: number }) {
  const href = `/clip/${clip.id}`;
  return (
    <>
      <Link href={href} className="block">
        <Thumbnail src={clip.video.thumbnail} duration={clip.end - clip.start} progress={null} rounded="rounded-lg" />
      </Link>
      <Link href={href} title={clip.title} translate="no">
        <h3 translate="no" className="mt-2 line-clamp-2 text-sm leading-5 font-medium">{clip.title}</h3>
      </Link>
      <div className="mt-0.5 text-xs leading-[18px] text-muted">
        <p className="truncate">Clipped by <span translate="no">{clip.author.name}</span></p>
        <Stats views={clip.views} ago={formatAgoShort(clip.createdAt, now)} />
      </div>
    </>
  );
}
