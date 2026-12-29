"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/icons";
import { formatDuration } from "@/lib/format";
import { useCan } from "./Access";
import NavFrame, { type NavItem } from "./NavFrame";

export default function VideoNav({ video, partner, shared = false }: { video: { id: string; title: string; thumbnail: string; duration: number }; partner: boolean; shared?: boolean }) {
  const pathname = usePathname();
  const [canView, canEdit] = [useCan("view"), useCan("edit")];
  const base = `/studio/video/${video.id}`;
  const all: NavItem[] = [
    { label: "Details", href: `${base}/edit`, icon: "edit" },
    { label: "Insights", href: `${base}/analytics`, icon: "analytics" },
    ...(canEdit ? [{ label: "Editor", href: `${base}/editor`, icon: "movies" as const }] : []),
    { label: "Comments", href: `/studio/comments?video=${video.id}`, icon: "comment" },
    { label: "Languages", href: `${base}/translations`, icon: "subtitles" },
    ...(partner ? [{ label: "Earn", href: `${base}/monetization`, icon: "purchases" as const }] : []),
    { label: "Claims", href: `${base}/copyright`, icon: "claims" },
  ];
  const only = shared ? "Insights" : canView ? null : "Languages";
  const [back, home] = shared ? ["Collaborations", "/studio/content?tab=collaborations"] : canView ? ["Channel content", "/studio/content"] : ["Channel languages", "/studio/subtitles"];
  return (
    <NavFrame items={all.filter((i) => !only || i.label === only)} active={(href) => pathname === href.split("?")[0]}>
      <Link href={home} className="mx-5 flex h-12 shrink-0 items-center gap-6 px-3 font-medium mini:mx-3">
        <Icon name="back" className="shrink-0" />
        <span className="mini:sr-only">{back}</span>
      </Link>
      <div className="px-6 pt-1 pb-5 mini:hidden">
        <a href={`/watch?v=${video.id}`} target="_blank" rel="noreferrer" title="Watch on YouTube" className="relative block aspect-video w-52 overflow-hidden rounded-lg bg-skeleton">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={video.thumbnail} alt="" className="size-full object-cover" />
          {video.duration > 0 && <span className="absolute right-2 bottom-2 rounded bg-black/60 px-1 text-xs leading-[18px] font-medium text-white">{formatDuration(video.duration)}</span>}
        </a>
        <p className="mt-[15px] px-2 text-xs font-medium">{shared ? "Collaboration" : "Your video"}</p>
        <p className="mt-1 truncate px-2 text-xs text-muted" title={video.title}>
          {video.title}
        </p>
      </div>
    </NavFrame>
  );
}
