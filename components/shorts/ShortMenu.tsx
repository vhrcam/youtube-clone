"use client";

import { useCallback, useState } from "react";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { CheckIcon } from "@/components/player/icons";
import { openFeedback } from "@/components/shell/FeedbackPanel";
import { ChevronLeftIcon, DislikeFilledIcon, DislikeIcon, MoreVertIcon } from "@/components/watch/icons";
import { DescriptionIcon, FeedbackIcon, FullscreenIcon, ReportIcon, SpeedIcon } from "./icons";

const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const speedName = (rate: number) => (rate === 1 ? "Normal" : String(rate));

type Props = {
  signedIn: boolean;
  disliked: boolean;
  rate: number;
  onDescription: () => void;
  onDislike: () => void;
  onFullscreen: () => void;
  onRate: (rate: number) => void;
  onReport: () => void;
};

export default function ShortMenu({ signedIn, disliked, rate, onDescription, onDislike, onFullscreen, onRate, onReport }: Props) {
  const [open, setOpen] = useState(false);
  const [speeds, setSpeeds] = useState(false);
  const close = useCallback(() => {
    setOpen(false);
    setSpeeds(false);
  }, []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  const run = (fn: () => void) => () => {
    close();
    fn();
  };

  return (
    <div ref={ref} className="relative">
      <button aria-label="More actions" aria-haspopup="menu" aria-expanded={open} className="grid size-12 place-items-center" onClick={() => (open ? close() : setOpen(true))}>
        <MoreVertIcon className="size-6" />
      </button>
      {open && (
        <MenuPanel className="top-full left-0 mt-2 w-[282px] text-text">
          {speeds ? (
            <>
              <button className="mb-2 flex h-12 w-full items-center gap-2 border-b border-divider px-2 text-base" onClick={() => setSpeeds(false)}>
                <ChevronLeftIcon className="size-6" />
                Playback speed
              </button>
              {SPEEDS.map((r) => (
                <MenuItem key={r} icon={r === rate ? <CheckIcon className="size-6" /> : <span />} onClick={run(() => onRate(r))}>
                  {speedName(r)}
                </MenuItem>
              ))}
            </>
          ) : (
            <>
              <MenuItem icon={<DescriptionIcon className="size-6" />} onClick={run(onDescription)}>
                Description
              </MenuItem>
              {signedIn && (
                <MenuItem icon={disliked ? <DislikeFilledIcon className="size-6" /> : <DislikeIcon className="size-6" />} onClick={run(onDislike)}>
                  Dislike
                </MenuItem>
              )}
              <MenuItem icon={<FullscreenIcon className="size-6" />} onClick={run(onFullscreen)}>
                Full screen
              </MenuItem>
              <MenuItem icon={<SpeedIcon className="size-6" />} onClick={() => setSpeeds(true)} end={<span className="ml-2 text-muted">{speedName(rate)}</span>}>
                Playback speed
              </MenuItem>
              <MenuItem icon={<ReportIcon className="size-6" />} onClick={run(onReport)}>
                Report
              </MenuItem>
              <MenuItem icon={<FeedbackIcon className="size-6" />} onClick={run(openFeedback)}>
                Send feedback
              </MenuItem>
            </>
          )}
        </MenuPanel>
      )}
    </div>
  );
}
