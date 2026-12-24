"use client";

import { useEffect, useState } from "react";
import { CollabAvatars, openCollaborators } from "@/components/channel/Collaborators";
import { ChannelLabel } from "@/components/video/ChannelName";
import type { ChannelRef } from "@/lib/session";
import type { Notify } from "@/lib/subscriptions";

export default function CollabOwner({ video }: { video: { id: string; channel: ChannelRef; collaborators: ChannelRef[] } }) {
  const { id, channel, collaborators } = video;
  return (
    <>
      <div className="shrink-0">
        <CollabAvatars video={video} size={32} />
      </div>
      <button onClick={() => openCollaborators(id)} className="mr-6 ml-3 flex min-w-0 items-center gap-1 text-base leading-[22px] font-medium">
        <ChannelLabel name={channel.name} verified={channel.verified} />
        <span className="shrink-0">and</span>
        {collaborators.length > 1 ? <span className="shrink-0">{collaborators.length} more</span> : <ChannelLabel name={collaborators[0].name} verified={collaborators[0].verified} />}
      </button>
    </>
  );
}

export function CollabSubscribe({ videoId, channelId, initial }: { videoId: string; channelId: string; initial: Notify | null }) {
  const [notify, setNotify] = useState(initial);

  useEffect(() => {
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent<{ channelId: string; notify: Notify | null }>).detail;
      if (detail.channelId === channelId) setNotify(detail.notify);
    };
    window.addEventListener("yt:subscription", onChange);
    return () => window.removeEventListener("yt:subscription", onChange);
  }, [channelId]);

  return (
    <button
      onClick={() => openCollaborators(videoId)}
      className={`h-10 shrink-0 rounded-full px-4 text-sm font-medium ${notify ? "bg-chip hover:bg-chip-hover" : "bg-cta text-cta-text hover:opacity-90"}`}
    >
      {notify ? "Subscribed" : "Subscribe"}
    </button>
  );
}
