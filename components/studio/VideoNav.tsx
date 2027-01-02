"use client";

import { usePathname } from "next/navigation";
import { formatDuration } from "@/lib/format";
import { useCan } from "./Access";
import NavFrame, { NavHead, type NavItem } from "./NavFrame";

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
  const back: [string, string] = shared ? ["Collaborations", "/studio/content?tab=collaborations"] : canView ? ["Channel content", "/studio/content"] : ["Channel languages", "/studio/subtitles"];
  return (
    <NavFrame items={all.filter((i) => !only || i.label === only)} active={(href) => pathname === href.split("?")[0]}>
      <NavHead back={back} href={`/watch?v=${video.id}`} image={video.thumbnail} name={shared ? "Collaboration" : "Your video"} title={video.title}>
        {video.duration > 0 && <span className="absolute right-2 bottom-2 rounded bg-black/60 px-1 text-xs leading-[18px] font-medium text-white">{formatDuration(video.duration)}</span>}
      </NavHead>
    </NavFrame>
  );
}
