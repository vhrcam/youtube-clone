"use client";

import { useCallback, useState } from "react";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { openSave, openShare } from "./events";
import { MoreIcon, SaveFilledIcon, SaveIcon, ShareIcon } from "./icons";

const pill = "flex h-10 shrink-0 items-center justify-center rounded-full bg-chip text-sm font-medium hover:bg-chip-hover active:bg-press";

export default function Actions({ videoId, saved, transcript }: { videoId: string; saved: boolean; transcript: boolean }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);

  return (
    <>
      <button
        aria-label="Share"
        className={`${pill} w-10 @min-[1000px]:w-auto @min-[1000px]:pr-4 @min-[1000px]:pl-3`}
        onClick={() => openShare(videoId, Math.floor(document.querySelector<HTMLVideoElement>("[data-player] video")?.currentTime ?? 0))}
      >
        <ShareIcon className="size-6" />
        <span className="ml-1.5 hidden @min-[1000px]:inline">Share</span>
      </button>
      <button aria-label="Save to playlist" className={`${pill} w-10 @min-[1000px]:w-auto @min-[1000px]:pr-4 @min-[1000px]:pl-3`} onClick={() => openSave(videoId)}>
        {saved ? <SaveFilledIcon className="size-6" /> : <SaveIcon className="size-6" />}
        <span className="ml-1.5 hidden @min-[1000px]:inline">Save</span>
      </button>
      <div ref={ref} className="relative">
        <button aria-label="More actions" className={`${pill} w-10`} onClick={() => setOpen(!open)}>
          <MoreIcon className="size-6" />
        </button>
        {open && (
          <MenuPanel className="top-11 right-0 w-max min-w-[200px]">
            {transcript && (
              <MenuItem
                icon={<Icon name="playlists" />}
                onClick={() => {
                  close();
                  window.dispatchEvent(new CustomEvent("yt:transcript"));
                }}
              >
                Show transcript
              </MenuItem>
            )}
            <MenuItem icon={<Icon name="flag" />} href="/unavailable">
              Report
            </MenuItem>
          </MenuPanel>
        )}
      </div>
    </>
  );
}
