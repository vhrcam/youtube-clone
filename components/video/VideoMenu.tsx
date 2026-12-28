"use client";

import { useCallback, useState } from "react";
import { Icon } from "@/components/icons";
import { MenuDivider, MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { toast } from "@/components/Toast";
import { addToQueue, openSave, openShare, saveToWatchLater } from "@/components/watch/events";
import { SaveIcon, ShareIcon } from "@/components/watch/icons";
import { hideChannel, notInterested, undoHideChannel, undoNotInterested } from "@/lib/actions/feedback";
import { openReport } from "@/components/shell/ReportDialog";
import { useRemovable } from "./Removable";

export default function VideoMenu({
  videoId,
  channelId,
  className = "relative",
  short = false,
  signedIn = true,
  kids = false,
}: {
  videoId: string;
  channelId: string;
  className?: string;
  short?: boolean;
  signedIn?: boolean;
  kids?: boolean;
}) {
  const onHidden = useRemovable();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  const run = (fn: () => void) => () => {
    close();
    fn();
  };

  return (
    <div ref={ref} data-open={open || undefined} className={className}>
      <button
        aria-label="Action menu"
        onClick={(e) => {
          e.preventDefault();
          setOpen(!open);
        }}
        className="flex size-10 items-center justify-center rounded-full active:bg-press"
      >
        <Icon name="more" />
      </button>
      {open && (
        <MenuPanel className="top-10 right-0 w-max min-w-[220px]">
          {!short && (
            <MenuItem icon={<Icon name="playlists" />} onClick={run(() => addToQueue(videoId))}>
              Add to queue
            </MenuItem>
          )}
          {!short && signedIn && (
            <MenuItem icon={<Icon name="watchLater" />} onClick={run(() => saveToWatchLater(videoId))}>
              Save to Watch later
            </MenuItem>
          )}
          {signedIn && (
            <MenuItem icon={<SaveIcon className="size-6" />} onClick={run(() => openSave(videoId, kids))}>
              Save to playlist
            </MenuItem>
          )}
          <MenuItem icon={<ShareIcon className="size-6" />} onClick={run(() => openShare(videoId))}>
            Share
          </MenuItem>
          {signedIn && (
            <>
              <MenuDivider />
              <MenuItem
                icon={<Icon name="block" />}
                onClick={run(async () => {
                  await notInterested(videoId);
                  if (onHidden) onHidden("video");
                  else toast("Video removed", { action: { label: "Undo", onClick: () => undoNotInterested(videoId) } });
                })}
              >
                Not interested
              </MenuItem>
              <MenuItem
                icon={<Icon name="minusCircle" />}
                onClick={run(async () => {
                  await hideChannel(channelId);
                  if (onHidden) onHidden("channel");
                  else toast("We won't recommend this channel to you again", { action: { label: "Undo", onClick: () => undoHideChannel(channelId) } });
                })}
              >
                Don&apos;t recommend channel
              </MenuItem>
              <MenuItem icon={<Icon name="flag" />} onClick={run(() => openReport({ videoId }))}>
                Report
              </MenuItem>
            </>
          )}
        </MenuPanel>
      )}
    </div>
  );
}
