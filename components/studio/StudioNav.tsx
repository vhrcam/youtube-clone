"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { type Ability, can } from "@/lib/roles";
import { useRole } from "./Access";
import NavFrame, { type NavItem } from "./NavFrame";

const ITEMS: (NavItem & { needs?: Ability })[] = [
  { label: "Dashboard", href: "/studio", icon: "dashboard", needs: "view" },
  { label: "Content", href: "/studio/content", icon: "content", needs: "view" },
  { label: "Insights", href: "/studio/analytics", icon: "analytics", needs: "view" },
  { label: "Community", href: "/studio/comments", icon: "community", needs: "view" },
  { label: "Languages", href: "/studio/subtitles", icon: "subtitles" },
  { label: "Content detection", href: "/studio/copyright", icon: "copyright", needs: "view" },
  { label: "Earn", href: "/studio/earn", icon: "purchases", needs: "revenue" },
  { label: "Customization", href: "/studio/customization", icon: "customize", needs: "view" },
  { label: "Audio library", href: "/studio/music", icon: "audioLibrary", needs: "view" },
];

export default function StudioNav({ channel }: { channel: { name: string; handle: string; avatar: string | null; verified: boolean } }) {
  const pathname = usePathname();
  const role = useRole();
  if (/^\/studio\/(video|playlist|live)(\/|$)/.test(pathname)) return null;
  return (
    <NavFrame items={ITEMS.filter((item) => !item.needs || can(role, item.needs))} active={(href) => (href === "/studio" ? pathname === href : pathname.startsWith(href))}>
      <div className="flex flex-col items-center px-5 pt-6 pb-5 text-center mini:px-0 mini:pt-3">
        <Link href={`/@${channel.handle}`} title="View channel on YouTube">
          <Avatar src={channel.avatar} name={channel.name} size={112} className="mini:hidden" />
          <Avatar src={channel.avatar} name={channel.name} size={32} className="not-mini:hidden" />
        </Link>
        <p className="mt-[15px] text-xs font-medium mini:hidden">Your channel</p>
        <p className="mt-1 flex max-w-full items-center gap-1 text-xs text-muted mini:hidden">
          <span className="truncate">{channel.name}</span>
          {channel.verified && <Icon name="verified" size={14} className="shrink-0" />}
        </p>
      </div>
    </NavFrame>
  );
}
