"use client";

import Link from "next/link";
import { Icon } from "@/components/icons";
import { Only } from "../Access";
import { openUpload } from "../events";

const circle = "flex size-[38px] items-center justify-center rounded-full border border-studio-border hover:bg-hover";

export default function Actions({ handle }: { handle: string }) {
  return (
    <Only>
      <div className="flex gap-2.5">
        <button aria-label="Upload videos" title="Upload videos" onClick={() => openUpload()} className={circle}>
          <Icon name="upload" />
        </button>
        <Link href="/studio/live" aria-label="Go live" title="Go live" className={circle}>
          <Icon name="goLive" />
        </Link>
        <Link href={`/@${handle}/posts`} aria-label="Create post" title="Create post" className={circle}>
          <Icon name="createPost" />
        </Link>
      </div>
    </Only>
  );
}
