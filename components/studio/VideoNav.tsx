"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { openFeedback } from "@/components/shell/FeedbackPanel";
import { useCan } from "./Access";
import { openStudioSettings } from "./SettingsDialog";

export default function VideoNav({ video, partner, shared = false }: { video: { id: string; title: string; thumbnail: string }; partner: boolean; shared?: boolean }) {
  const pathname = usePathname();
  const canEdit = useCan("edit");
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  useEffect(() => {
    const toggle = () => setOpenAt((at) => (at === location.pathname ? null : location.pathname));
    window.addEventListener("studio:nav", toggle);
    return () => window.removeEventListener("studio:nav", toggle);
  }, []);
  const base = `/studio/video/${video.id}`;
  const all: { label: string; href: string; icon: IconName }[] = [
    { label: "Details", href: `${base}/edit`, icon: "edit" },
    { label: "Insights", href: `${base}/analytics`, icon: "analytics" },
    ...(canEdit ? [{ label: "Editor", href: `${base}/editor`, icon: "clip" as const }] : []),
    { label: "Comments", href: `/studio/comments?video=${video.id}`, icon: "comment" },
    { label: "Subtitles", href: "/studio/subtitles", icon: "subtitles" },
    { label: "Copyright", href: "/studio/copyright", icon: "copyright" },
    ...(partner ? [{ label: "Monetization", href: `${base}/monetization`, icon: "purchases" as const }] : []),
  ];
  const items = shared ? all.filter((i) => i.label === "Insights") : all;
  return (
    <>
      {open && <div className="fixed inset-0 top-16 z-20 bg-scrim lg:hidden" onClick={() => setOpenAt(null)} />}
      <nav className={`fixed top-16 bottom-0 left-0 z-30 w-[255px] flex-col overflow-y-auto border-r border-studio-border bg-studio-card lg:flex ${open ? "flex" : "hidden"}`}>
        <Link href={shared ? "/studio/content?tab=collaborations" : "/studio/content"} className="flex h-12 shrink-0 items-center gap-4 px-4 text-[15px] hover:bg-hover">
          <Icon name="back" className="text-muted" />
          {shared ? "Collaborations" : "Channel content"}
        </Link>
        <div className="px-4 pt-2 pb-4">
          <a href={`/watch?v=${video.id}`} target="_blank" rel="noreferrer" title="Watch on YouTube" className="block aspect-video overflow-hidden rounded-lg bg-skeleton">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={video.thumbnail} alt="" className="size-full object-cover" />
          </a>
          <p className="mt-3 text-[15px] font-medium">{shared ? "Collaboration" : "Your video"}</p>
          <p className="line-clamp-2 text-[13px] text-muted" title={video.title}>
            {video.title}
          </p>
        </div>
        <div className="flex-1">
          {items.map((item) => {
            const on = pathname === item.href.split("?")[0];
            return (
              <Link key={item.label} href={item.href} className={`relative flex h-12 items-center gap-6 px-6 text-[15px] hover:bg-hover ${on ? "bg-hover font-medium text-[#cc0000] dark:text-[#ff4e45]" : ""}`}>
                {on && <span className="absolute inset-y-0 left-0 w-[3px] bg-[#cc0000] dark:bg-[#ff4e45]" />}
                <Icon name={item.icon} className={on ? "" : "text-muted"} />
                {item.label}
              </Link>
            );
          })}
        </div>
        <div className="border-t border-studio-border py-2">
          <button onClick={openStudioSettings} className="flex h-12 w-full items-center gap-6 px-6 text-[15px] hover:bg-hover">
            <Icon name="settings" className="text-muted" />
            Settings
          </button>
          <button onClick={openFeedback} className="flex h-12 w-full items-center gap-6 px-6 text-[15px] hover:bg-hover">
            <Icon name="feedback" className="text-muted" />
            Send feedback
          </button>
        </div>
      </nav>
    </>
  );
}
