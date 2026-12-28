"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import ChannelName, { ChannelLabel } from "@/components/video/ChannelName";
import Modal, { CloseButton } from "@/components/watch/Modal";
import { videoChannels } from "@/lib/actions/collabs";
import { creditLine } from "@/lib/credits";
import { formatSubscribers } from "@/lib/format";
import type { ChannelRef } from "@/lib/session";
import SubscribeButton from "./SubscribeButton";

type Credited = { id: string; channel: ChannelRef; collaborators?: ChannelRef[] };

const OPEN = "yt:collaborators";

export const openCollaborators = (videoId: string) => window.dispatchEvent(new CustomEvent(OPEN, { detail: videoId }));

export function CollabNames({ video, className = "" }: { video: Credited; className?: string }) {
  if (!video.collaborators?.length) return <ChannelName channel={video.channel} className={className} />;
  const names = creditLine(video);
  return (
    <button type="button" title={names} onClick={() => openCollaborators(video.id)} className={`block max-w-full truncate text-left hover:text-text ${className}`}>
      {names}
    </button>
  );
}

export function CollabAvatars({ video, size = 36, row = false, className = "" }: { video: Credited; size?: number; row?: boolean; className?: string }) {
  const { channel, collaborators } = video;
  if (!collaborators?.length) {
    return (
      <Link href={`/@${channel.handle}`} className={`shrink-0 ${className}`} aria-label={channel.name}>
        <Avatar src={channel.avatar} name={channel.name} size={size} />
      </Link>
    );
  }
  const small = Math.round(size * 0.68);
  const cut = `radial-gradient(circle at ${size * 0.05}px ${size * 0.05}px, transparent ${size * 0.375}px, #000 ${size * 0.375 + 0.5}px)`;
  return (
    <button
      type="button"
      aria-label={creditLine(video)}
      onClick={() => openCollaborators(video.id)}
      className={`relative flex shrink-0 self-start ${className}`}
      style={{ width: row ? size * 2 : size, height: size }}
    >
      {row ? (
        [channel, collaborators[0]].map((c) => <Avatar key={c.id} src={c.avatar} name={c.name} size={size} />)
      ) : (
        <>
          <span className="absolute right-0 bottom-0" style={{ mask: cut }}>
            <Avatar src={collaborators[0].avatar} name={collaborators[0].name} size={small} />
          </span>
          <Avatar src={channel.avatar} name={channel.name} size={small} className="absolute top-0 left-0" />
        </>
      )}
    </button>
  );
}

function Channels({ videoId, onClose }: { videoId: string; onClose: () => void }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof videoChannels>> | undefined>(undefined);

  useEffect(() => {
    let closed = false;
    videoChannels(videoId)
      .catch(() => null)
      .then((d) => !closed && setData(d));
    return () => {
      closed = true;
    };
  }, [videoId]);

  if (data === null) return <p className="px-6 pb-6 text-sm text-muted">This video isn&apos;t available anymore.</p>;
  const scroll = (data?.channels.length ?? 0) > 5;
  return (
    <ul className={`px-6 pb-4 ${scroll ? "max-h-[60vh] overflow-y-auto" : ""}`}>
      {data
        ? data.channels.map((c, i) => (
            <li key={c.id} className="flex h-[72px] items-center gap-4">
              <Link href={`/@${c.handle}`} onClick={onClose} className="flex min-w-0 flex-1 items-center gap-4">
                <Avatar src={c.avatar} name={c.name} size={48} />
                <span className="min-w-0">
                  <span className="flex items-center gap-1 text-base leading-[22px] font-medium">
                    <ChannelLabel name={c.name} verified={c.verified} />
                  </span>
                  <span className="block truncate text-xs leading-[18px] text-muted">
                    <span translate="no">@{c.handle}</span> • {formatSubscribers(c.subscribers)}
                  </span>
                </span>
              </Link>
              {!c.own && <SubscribeButton channel={{ id: c.id, name: c.name }} initial={c.notify} signedIn={data.signedIn} up={scroll && i > 2} />}
            </li>
          ))
        : [0, 1].map((i) => (
            <li key={i} className="flex h-[72px] items-center gap-4">
              <span className="size-12 rounded-full bg-skeleton" />
              <span className="h-4 w-40 rounded bg-skeleton" />
            </li>
          ))}
    </ul>
  );
}

export default function CollaboratorsDialog() {
  const [videoId, setVideoId] = useState<string | null>(null);
  const close = useCallback(() => setVideoId(null), []);

  useEffect(() => {
    const open = (e: Event) => setVideoId((e as CustomEvent<string>).detail);
    window.addEventListener(OPEN, open);
    return () => window.removeEventListener(OPEN, open);
  }, []);

  if (!videoId) return null;
  return (
    <Modal label="Collaborators" onClose={close} className="w-[480px]">
      <h2 className="px-6 pt-5 pb-3 text-xl leading-7 font-bold">Collaborators</h2>
      <CloseButton onClick={close} />
      <Channels key={videoId} videoId={videoId} onClose={close} />
    </Modal>
  );
}
