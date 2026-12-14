"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Avatar from "@/components/Avatar";
import { Icon, type IconName } from "@/components/icons";

const ITEMS: { label: string; href: string; icon: IconName }[] = [
  { label: "Dashboard", href: "/studio", icon: "dashboard" },
  { label: "Content", href: "/studio/content", icon: "content" },
  { label: "Analytics", href: "/studio/analytics", icon: "analytics" },
  { label: "Community", href: "/studio/comments", icon: "community" },
  { label: "Subtitles", href: "/studio/unavailable", icon: "subtitles" },
  { label: "Copyright", href: "/studio/unavailable", icon: "copyright" },
  { label: "Earn", href: "/studio/unavailable", icon: "purchases" },
  { label: "Customization", href: "/studio/customization", icon: "customize" },
  { label: "Audio library", href: "/studio/unavailable", icon: "audioLibrary" },
];

export default function StudioNav({ channel }: { channel: { name: string; handle: string; avatar: string | null } }) {
  const pathname = usePathname();
  const active = (href: string) => (href === "/studio" ? pathname === "/studio" : pathname.startsWith(href));
  return (
    <nav className="fixed top-16 bottom-0 left-0 z-30 flex w-[255px] flex-col overflow-y-auto border-r border-studio-border bg-studio-card">
      <div className="flex flex-col items-center px-4 pt-4 pb-3 text-center">
        <Link href={`/@${channel.handle}`} title="View channel on YouTube">
          <Avatar src={channel.avatar} name={channel.name} size={112} />
        </Link>
        <p className="mt-3 text-[15px] font-medium">Your channel</p>
        <p className="w-full truncate text-[13px] text-muted">{channel.name}</p>
      </div>
      <div className="flex-1">
        {ITEMS.map((item) => {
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
        <Link href="/studio/unavailable" className="flex h-12 items-center gap-6 px-6 text-[15px] hover:bg-hover">
          <Icon name="settings" className="text-muted" />
          Settings
        </Link>
        <Link href="/studio/unavailable" className="flex h-12 items-center gap-6 px-6 text-[15px] hover:bg-hover">
          <Icon name="feedback" className="text-muted" />
          Send feedback
        </Link>
      </div>
    </nav>
  );
}
