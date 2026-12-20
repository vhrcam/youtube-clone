"use client";

import Link from "next/link";
import { Icon } from "@/components/icons";
import Logo from "@/components/Logo";
import { BRAND } from "@/lib/brand";
import Modal, { CloseButton } from "./Modal";

const PERKS = [
  ["Download videos", "Save videos to watch offline on your computer and phone"],
  ["Ad-free", "Watch videos without interruptions"],
  ["Background play", "Keep listening when you switch apps or lock your screen"],
];

export default function DownloadDialog({ onClose }: { onClose: () => void }) {
  return (
    <Modal label={`${BRAND} Premium`} onClose={onClose} className="w-[440px]">
      <CloseButton onClick={onClose} />
      <div className="px-6 pt-6">
        <div className="flex items-center gap-1">
          <Logo className="h-5 w-[93px]" />
          <span className="text-[17px] leading-5 font-medium tracking-tight">Premium</span>
        </div>
        <h2 className="mt-5 text-xl font-bold">Download videos with {BRAND} Premium</h2>
        <p className="mt-2 text-sm text-muted">Watch offline when you don&apos;t have a connection, without ads, and in the background.</p>
        <ul className="mt-5 space-y-4">
          {PERKS.map(([title, text]) => (
            <li key={title} className="flex gap-4">
              <Icon name="check" className="shrink-0 text-blue" />
              <span className="text-sm">
                <span className="block font-medium">{title}</span>
                <span className="block text-muted">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex justify-end gap-2 px-6 pt-6 pb-4">
        <Link href="/unavailable" onClick={onClose} className="flex h-9 items-center rounded-full px-4 text-sm font-medium text-blue hover:bg-blue-hover">
          Get {BRAND} Premium
        </Link>
        <Link href="/unavailable" onClick={onClose} className="flex h-9 items-center rounded-full bg-[#065fd4] px-4 text-sm font-medium text-white hover:bg-[#0556bf] dark:bg-[#3ea6ff] dark:text-[#0f0f0f] dark:hover:bg-[#65b8ff]">
          Try it free
        </Link>
      </div>
    </Modal>
  );
}
