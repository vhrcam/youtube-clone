"use client";

import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { openReport } from "@/components/shell/ReportDialog";
import SignInCard from "@/components/SignInCard";
import type { HypeState } from "@/lib/hype";
import { openClip, openSave, openShare } from "./events";
import { type DownloadProp, useDownloader } from "./DownloadButton";
import HypeDialog from "./HypeDialog";
import { HypeIcon, MoreIcon, SaveFilledIcon, SaveIcon, ShareIcon, ThanksIcon } from "./icons";
import { SignInModal } from "./Modal";
import ThanksDialog, { type ThanksProp } from "./ThanksDialog";

const pill = "flex h-10 shrink-0 items-center justify-center rounded-full bg-chip text-sm font-medium hover:bg-chip-hover active:bg-press";

type Props = { videoId: string; saved: boolean; signedIn: boolean; transcript: boolean; clip: boolean; channel: string; hype: HypeState | null; download: DownloadProp | null; thanks: ThanksProp | null };

export default function Actions({ videoId, saved: initialSaved, signedIn, transcript, clip, channel, hype: initialHype, download, thanks }: Props) {
  const [open, setOpen] = useState(false);
  const [card, setCard] = useState(false);
  const [saved, setSaved] = useState(initialSaved);
  const [hype, setHype] = useState(initialHype);
  const [hyping, setHyping] = useState(false);
  const dl = useDownloader(signedIn ? download : null);
  const [thanking, setThanking] = useState(false);
  const canHype = Boolean(hype?.eligible) && hype?.reason !== "You can't hype your own video";
  const close = useCallback(() => setOpen(false), []);
  const closeCard = useCallback(() => setCard(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  const cardRef = useDismiss<HTMLDivElement>(card, closeCard);

  useEffect(() => {
    const onSaved = (e: Event) => {
      const detail = (e as CustomEvent<{ videoId: string; saved: boolean }>).detail;
      if (detail.videoId === videoId) setSaved(detail.saved);
    };
    const onHyped = (e: Event) => {
      const detail = (e as CustomEvent<{ videoId: string; state: HypeState }>).detail;
      if (detail.videoId === videoId) setHype(detail.state);
    };
    const onOpenHype = (e: Event) => {
      if ((e as CustomEvent<{ videoId: string }>).detail.videoId === videoId) setHyping(true);
    };
    window.addEventListener("yt:saved", onSaved);
    window.addEventListener("yt:hyped", onHyped);
    window.addEventListener("yt:hype-open", onOpenHype);
    return () => {
      window.removeEventListener("yt:saved", onSaved);
      window.removeEventListener("yt:hyped", onHyped);
      window.removeEventListener("yt:hype-open", onOpenHype);
    };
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
      {signedIn && download && (
        <button
          aria-label={dl.label}
          className={`${pill} w-10 @min-[1000px]:w-auto @min-[1000px]:pr-4 @min-[1000px]:pl-3 @max-[400px]:hidden`}
          onClick={() => void dl.click()}
        >
          {dl.icon}
          <span className="ml-1.5 hidden tabular-nums @min-[1000px]:inline">{dl.label}</span>
        </button>
      )}
      {thanks && (
        <button
          aria-label="Thanks"
          className={`${pill} w-10 @min-[1000px]:w-auto @min-[1000px]:pr-4 @min-[1000px]:pl-3 @max-[640px]:hidden`}
          onClick={() => setThanking(true)}
        >
          <ThanksIcon className="size-6" />
          <span className="ml-1.5 hidden @min-[1000px]:inline">Thanks</span>
        </button>
      )}
      <div ref={cardRef} className={`relative ${signedIn ? "@max-[400px]:hidden" : ""}`}>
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
            {signedIn && (
              <div className="@min-[400px]:hidden">
                {download && (
                  <MenuItem
                    icon={dl.icon}
                    onClick={() => {
                      close();
                      void dl.click();
                    }}
                  >
                    {dl.label}
                  </MenuItem>
                )}
                <MenuItem
                  icon={saved ? <SaveFilledIcon className="size-6" /> : <SaveIcon className="size-6" />}
                  onClick={() => {
                    close();
                    openSave(videoId);
                  }}
                >
                  Save
                </MenuItem>
              </div>
            )}
            {thanks && (
              <div className="@min-[640px]:hidden">
                <MenuItem
                  icon={<ThanksIcon className="size-6" />}
                  onClick={() => {
                    close();
                    setThanking(true);
                  }}
                >
                  Thanks
                </MenuItem>
              </div>
            )}
            {canHype && (
              <MenuItem
                icon={<HypeIcon className="size-6" />}
                onClick={() => {
                  close();
                  setHyping(true);
                }}
              >
                Hype
              </MenuItem>
            )}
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
      {dl.node}
      {thanking && thanks && <ThanksDialog videoId={videoId} thanks={thanks} onClose={() => setThanking(false)} />}
      {hyping && hype && signedIn && <HypeDialog videoId={videoId} channel={channel} initial={hype} onClose={() => setHyping(false)} />}
      {hyping && !signedIn && <SignInModal title="Want to hype this video?" text="Sign in to hype this video." onClose={() => setHyping(false)} />}
    </>
  );
}
