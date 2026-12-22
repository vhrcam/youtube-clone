"use client";

import { useCallback, useState } from "react";
import { useDismiss } from "@/components/Menu";
import SignInCard from "@/components/SignInCard";
import { reactToVideo } from "@/lib/actions/watch";
import { formatCount } from "@/lib/format";
import type { Reaction } from "@/lib/reactions";
import { DislikeFilledIcon, DislikeIcon, LikeFilledIcon, LikeIcon } from "./icons";

type Props = { videoId: string; likes: number; showLikes: boolean; initial: Reaction; signedIn: boolean };

export default function LikeButtons({ videoId, likes, showLikes, initial, signedIn }: Props) {
  const [value, setValue] = useState<Reaction>(initial);
  const [card, setCard] = useState<1 | -1 | null>(null);
  const close = useCallback(() => setCard(null), []);
  const ref = useDismiss<HTMLDivElement>(card !== null, close);
  const count = likes - (initial === 1 ? 1 : 0) + (value === 1 ? 1 : 0);

  const react = (v: 1 | -1) => {
    if (!signedIn) return setCard(card === v ? null : v);
    const next = value === v ? 0 : v;
    setValue(next);
    reactToVideo(videoId, next).catch(() => setValue(value));
  };

  return (
    <div ref={ref} className="relative flex h-10 shrink-0 items-center rounded-full bg-chip text-sm font-medium">
      <button
        aria-label={showLikes ? `like this video along with ${count.toLocaleString("en-US")} other people` : "I like this"}
        aria-pressed={value === 1}
        className="flex h-full items-center rounded-l-full px-4 hover:bg-chip-hover active:bg-press"
        onClick={() => react(1)}
      >
        {value === 1 ? <LikeFilledIcon className="size-6" /> : <LikeIcon className="size-6" />}
        {showLikes ? count > 0 && <span className="ml-1.5">{formatCount(count)}</span> : <span className="ml-1.5">Like</span>}
      </button>
      <span className="h-6 w-px bg-divider" />
      <button
        aria-label="Dislike this video"
        aria-pressed={value === -1}
        className="flex h-full items-center rounded-r-full px-4 hover:bg-chip-hover active:bg-press"
        onClick={() => react(-1)}
      >
        {value === -1 ? <DislikeFilledIcon className="size-6" /> : <DislikeIcon className="size-6" />}
      </button>
      {card && (
        <SignInCard
          className="absolute top-12 right-0"
          title={card === 1 ? "Like this video?" : "Don't like this video?"}
          text="Sign in to make your opinion count."
        />
      )}
    </div>
  );
}
