"use client";

import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { openReport } from "@/components/shell/ReportDialog";
import SignInCard from "@/components/SignInCard";
import { openClip, openSave, openShare } from "./events";
import { MoreIcon, SaveFilledIcon, SaveIcon, ShareIcon } from "./icons";

const pill = "flex h-10 shrink-0 items-center justify-center rounded-full bg-chip text-sm font-medium hover:bg-chip-hover active:bg-press";

type Props = { videoId: string; saved: boolean; signedIn: boolean; transcript: boolean; clip: boolean };

export default function Actions({ videoId, saved: initialSaved, signedIn, transcript, clip }: Props) {
  const [open, setOpen] = useState(false);
  const [card, setCard] = useState(false);
  const [saved, setSaved] = useState(initialSaved);
  const close = useCallback(() => setOpen(false), []);
  const closeCard = useCallback(() => setCard(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  const cardRef = useDismiss<HTMLDivElement>(card, closeCard);

  useEffect(() => {
    const onSaved = (e: Event) => {
      const detail = (e as CustomEvent<{ videoId: string; saved: boolean }>).detail;
      if (detail.videoId === videoId) setSaved(detail.saved);
    };
    window.addEventListener("yt:saved", onSaved);
    return () => window.removeEventListener("yt:saved", onSaved);
  }, [videoId]);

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
      <div ref={cardRef} className="relative">
        <button
          aria-label="Save to playlist"
          className={`${pill} w-10 @min-[1000px]:w-auto @min-[1000px]:pr-4 @min-[1000px]:pl-3`}
          onClick={() => (signedIn ? openSave(videoId) : setCard(!card))}
        >
          {saved ? <SaveFilledIcon className="size-6" /> : <SaveIcon className="size-6" />}
          <span className="ml-1.5 hidden @min-[1000px]:inline">Save</span>
        </button>
        {card && <SignInCard className="absolute top-12 right-0" title="Want to watch this again later?" text="Sign in to add this video to a playlist." />}
      </div>
      <div ref={ref} className="relative">
        <button aria-label="More actions" className={`${pill} w-10`} onClick={() => setOpen(!open)}>
          <MoreIcon className="size-6" />
        </button>
        {open && (
          <MenuPanel className="top-11 right-0 w-max min-w-[200px]">
            {clip && (
              <MenuItem
                icon={<Icon name="clip" />}
                onClick={() => {
                  close();
                  openClip(videoId);
                }}
              >
                Clip
              </MenuItem>
            )}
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
            <MenuItem
              icon={<Icon name="flag" />}
              onClick={() => {
                close();
                openReport({ videoId });
              }}
            >
              Report
            </MenuItem>
          </MenuPanel>
        )}
      </div>
    </>
  );
}
