"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { openFeedback } from "@/components/shell/FeedbackPanel";
import { useCan } from "../Access";
import { openStudioSettings } from "../SettingsDialog";

const ITEMS: { label: string; href: string; icon: IconName }[] = [
  { label: "Stream", href: "/studio/live/stream", icon: "goLive" },
  { label: "Webcam", href: "/studio/live/webcam", icon: "camera" },
  { label: "Manage", href: "/studio/live/manage", icon: "scheduled" },
];

export default function LiveNav() {
  const pathname = usePathname();
  const canEdit = useCan("edit");
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  useEffect(() => {
    const toggle = () => setOpenAt((at) => (at === location.pathname ? null : location.pathname));
    window.addEventListener("studio:nav", toggle);
    return () => window.removeEventListener("studio:nav", toggle);
  }, []);
  return (
    <>
      {open && <div className="fixed inset-0 top-16 z-20 bg-scrim lg:hidden" onClick={() => setOpenAt(null)} />}
      <nav className={`fixed top-16 bottom-0 left-0 z-30 w-[255px] flex-col overflow-y-auto border-r border-studio-border bg-studio-card lg:flex ${open ? "flex" : "hidden"}`}>
        <Link href="/studio/content?tab=live" className="flex h-12 shrink-0 items-center gap-4 px-4 text-[15px] hover:bg-hover">
          <Icon name="back" className="text-muted" />
          Channel content
        </Link>
        <p className="px-6 pt-3 pb-4 text-[15px] font-medium">Live control room</p>
        <div className="flex-1">
          {ITEMS.filter((item) => canEdit || item.label !== "Webcam").map((item) => {
            const on = pathname === item.href;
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
