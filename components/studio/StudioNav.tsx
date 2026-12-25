"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon, type IconName } from "@/components/icons";
import { openFeedback } from "@/components/shell/FeedbackPanel";
import { type Ability, can } from "@/lib/roles";
import { useRole } from "./Access";
import { openStudioSettings } from "./SettingsDialog";

const ITEMS: { label: string; href: string; icon: IconName; needs?: Ability }[] = [
  { label: "Dashboard", href: "/studio", icon: "dashboard", needs: "view" },
  { label: "Content", href: "/studio/content", icon: "content", needs: "view" },
  { label: "Insights", href: "/studio/analytics", icon: "analytics", needs: "view" },
  { label: "Community", href: "/studio/comments", icon: "community", needs: "view" },
  { label: "Subtitles", href: "/studio/subtitles", icon: "subtitles" },
  { label: "Copyright", href: "/studio/copyright", icon: "copyright", needs: "view" },
  { label: "Earn", href: "/studio/earn", icon: "purchases", needs: "revenue" },
  { label: "Customization", href: "/studio/customization", icon: "customize", needs: "view" },
  { label: "Audio library", href: "/studio/music", icon: "audioLibrary", needs: "view" },
];

export default function StudioNav({ channel }: { channel: { name: string; handle: string; avatar: string | null } }) {
  const pathname = usePathname();
  const role = useRole();
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  useEffect(() => {
    const toggle = () => setOpenAt((at) => (at === location.pathname ? null : location.pathname));
    window.addEventListener("studio:nav", toggle);
    return () => window.removeEventListener("studio:nav", toggle);
  }, []);
  const active = (href: string) => (href === "/studio" ? pathname === "/studio" : pathname.startsWith(href));
  if (/^\/studio\/(video|live)(\/|$)/.test(pathname)) return null;
  return (
    <>
      {open && <div className="fixed inset-0 top-16 z-20 bg-scrim lg:hidden" onClick={() => setOpenAt(null)} />}
      <nav className={`fixed top-16 bottom-0 left-0 z-30 w-[255px] flex-col overflow-y-auto border-r border-studio-border bg-studio-card lg:flex ${open ? "flex" : "hidden"}`}>
        <div className="flex flex-col items-center px-4 pt-4 pb-3 text-center">
          <Link href={`/@${channel.handle}`} title="View channel on YouTube">
            <Avatar src={channel.avatar} name={channel.name} size={112} />
          </Link>
          <p className="mt-3 text-[15px] font-medium">Your channel</p>
          <p className="w-full truncate text-[13px] text-muted">{channel.name}</p>
        </div>
        <div className="flex-1">
          {ITEMS.filter((item) => !item.needs || can(role, item.needs)).map((item) => {
            const on = active(item.href) && item.href !== "/studio/unavailable";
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
