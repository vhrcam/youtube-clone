"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Logo from "@/components/Logo";
import { ShareIcon } from "@/components/watch/icons";
import ShareDialog from "@/components/watch/ShareDialog";
import { createEmbed, type EmbedResult, type EmbedSetup } from "./embed";
import { connectHost } from "./embedApi";
import EmbedTitle from "./EmbedTitle";
import Player from "./Player";
import { currentMedia } from "./store";

const RED_PLAY =
  "M63 14.87a7.885 7.885 0 00-5.56-5.56C52.54 8 32.88 8 32.88 8S13.23 8 8.32 9.31c-2.7.72-4.83 2.85-5.56 5.56C1.45 19.77 1.45 30 1.45 30s0 10.23 1.31 15.13c.72 2.7 2.85 4.83 5.56 5.56C13.23 52 32.88 52 32.88 52s19.66 0 24.56-1.31c2.7-.72 4.83-2.85 5.56-5.56C64.31 40.23 64.31 30 64.31 30s0-10.23-1.31-15.13z";

type Props = {
  page: EmbedResult | null;
  setup: EmbedSetup;
  controls: boolean;
  keyboard: boolean;
  fullscreen: boolean;
  privacy: boolean;
  api: { origin: string; widget: string } | null;
};

function Unavailable({ id, reason = "This video is unavailable" }: { id: string; reason?: string }) {
  return (
    <div className="fixed inset-0 flex items-center bg-[#0f0f0f] px-[12%] text-white">
      <div>
        <Logo className="h-10 w-[186px] text-white" />
        <h1 className="mt-4 text-2xl leading-8 font-bold">Video unavailable</h1>
        <p className="mt-4 text-sm leading-5 text-white/70">{reason}</p>
        <a href={`/watch?v=${encodeURIComponent(id)}`} target="_blank" rel="noopener" className="mt-6 inline-flex h-9 items-center rounded-full bg-white px-4 text-sm font-medium text-[#0f0f0f]">
          Watch video on YouTube
        </a>
      </div>
    </div>
  );
}

export default function EmbedPlayer({ page, setup, controls, keyboard, fullscreen, privacy, api }: Props) {
  const [embed] = useState(() => createEmbed(page, setup));
  const { shown, started, take, ids, index, loop, end } = useSyncExternalStore(embed.subscribe, embed.get, embed.get);
  const [share, setShare] = useState<{ start?: number } | null>(null);
  const playable = shown && "video" in shown ? shown : null;
  const hls = playable?.video.hls;
  const { origin, widget } = api ?? {};

  useEffect(() => {
    const open = (e: Event) => setShare({ start: (e as CustomEvent<{ start?: number }>).detail.start });
    window.addEventListener("yt:share", open);
    return () => window.removeEventListener("yt:share", open);
  }, []);

  useEffect(() => embed.refresh(page), [embed, page]);

  useEffect(() => {
    if (origin !== undefined && widget !== undefined) return connectHost(embed, origin, widget);
  }, [embed, origin, widget]);

  useEffect(() => {
    const el = started && currentMedia();
    if (el) return embed.attach(el);
  }, [embed, started, take, hls]);

  if (!shown) return <div className="fixed inset-0 bg-black" />;
  if (!playable) return <Unavailable id={shown.id} reason={"reason" in shown ? shown.reason : undefined} />;
  const { video, channel } = playable;
  const list = ids.length > 1;

  return (
    <div className="fixed inset-0 overflow-hidden bg-black text-white select-none">
      {started ? (
        <Player
          key={`${take} ${hls}`}
          video={video}
          mini={false}
          embed={{
            controls,
            keyboard,
            fullscreen,
            privacy,
            channel,
            end,
            prev: list && (loop || index > 0) ? embed.commands.previousVideo : null,
            next: list && (loop || index + 1 < ids.length) ? embed.commands.nextVideo : null,
            sound: embed.level,
            onSeek: embed.onSeek,
            onEnded: embed.onEnded,
            onBlocked: embed.onBlocked,
          }}
        />
      ) : (
        <>
          <div className="absolute inset-0 bg-contain bg-center bg-no-repeat" style={{ backgroundImage: `url(${video.poster})` }} />
          {controls && <EmbedTitle id={video.id} title={video.title} channel={channel} />}
          <button aria-label="Play video" className="absolute top-1/2 left-1/2 size-[72px] -translate-1/2" onClick={() => embed.commands.playVideo()}>
            <svg viewBox="0 0 67 60" className="size-full" aria-hidden>
              <path d={RED_PLAY} fill="#ff0033" />
              <path d="M26.6 39.43L42.93 30 26.6 20.57z" fill="#fff" />
            </svg>
          </button>
          {controls && (
            <>
              <div className="absolute bottom-3 left-[30px] grid h-12 w-14 place-items-center rounded-full bg-black/30">
                <button aria-label="Share" className="grid size-10 place-items-center rounded-full hover:bg-white/10" onClick={() => setShare({})}>
                  <ShareIcon className="size-6" />
                </button>
              </div>
              <a
                href={`/watch?v=${video.id}`}
                target="_blank"
                rel="noopener"
                className="absolute right-[30px] bottom-3 flex h-12 items-center gap-1.5 rounded-full bg-black/30 px-[22px] text-lg hover:bg-black/50"
              >
                Watch on
                <Logo className="h-5 w-[90px] text-white [&>path:first-of-type]:fill-white [&>path:nth-of-type(2)]:fill-[#0f0f0f]" />
              </a>
            </>
          )}
        </>
      )}
      {share && <ShareDialog videoId={video.id} start={share.start} onClose={() => setShare(null)} />}
    </div>
  );
}
