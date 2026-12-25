"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/icons";
import { useCan } from "../Access";
import NavFrame, { type NavItem } from "../NavFrame";

const ITEMS: NavItem[] = [
  { label: "Stream", href: "/studio/live/stream", icon: "goLive" },
  { label: "Webcam", href: "/studio/live/webcam", icon: "camera" },
  { label: "Manage", href: "/studio/live/manage", icon: "scheduled" },
];

export default function LiveNav() {
  const pathname = usePathname();
  const canEdit = useCan("edit");
  return (
    <NavFrame items={ITEMS.filter((item) => canEdit || item.label !== "Webcam")} active={(href) => pathname === href}>
      <Link href="/studio/content?tab=live" className="mx-5 flex h-12 shrink-0 items-center gap-6 px-3 font-medium mini:mx-3">
        <Icon name="back" className="shrink-0" />
        <span className="mini:sr-only">Channel content</span>
      </Link>
      <p className="px-8 pt-3 pb-4 text-xs font-medium mini:hidden">Live control room</p>
    </NavFrame>
  );
}
