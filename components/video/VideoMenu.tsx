"use client";

import { Icon } from "@/components/icons";
import { MenuDivider, MenuItem, PopMenu } from "@/components/Menu";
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

  return (
    <PopMenu className={className}>
      {!short && (
        <MenuItem icon={<Icon name="playlists" />} onClick={() => addToQueue(videoId)}>
          Add to queue
        </MenuItem>
      )}
      {!short && signedIn && (
        <MenuItem icon={<Icon name="watchLater" />} onClick={() => saveToWatchLater(videoId)}>
          Save to Watch later
        </MenuItem>
      )}
      {signedIn && (
        <MenuItem icon={<SaveIcon className="size-6" />} onClick={() => openSave(videoId, kids)}>
          Save to playlist
        </MenuItem>
      )}
      <MenuItem icon={<ShareIcon className="size-6" />} onClick={() => openShare(videoId)}>
        Share
      </MenuItem>
      {signedIn && (
        <>
          <MenuDivider />
          <MenuItem
            icon={<Icon name="block" />}
            onClick={async () => {
              await notInterested(videoId);
              if (onHidden) onHidden("video");
              else toast("Video removed", { action: { label: "Undo", onClick: () => undoNotInterested(videoId) } });
            }}
          >
            Not interested
          </MenuItem>
          <MenuItem
            icon={<Icon name="minusCircle" />}
            onClick={async () => {
              await hideChannel(channelId);
              if (onHidden) onHidden("channel");
              else toast("We won't recommend this channel to you again", { action: { label: "Undo", onClick: () => undoHideChannel(channelId) } });
            }}
          >
            Don&apos;t recommend channel
          </MenuItem>
          <MenuItem icon={<Icon name="flag" />} onClick={() => openReport({ videoId })}>
            Report
          </MenuItem>
        </>
      )}
    </PopMenu>
  );
}
