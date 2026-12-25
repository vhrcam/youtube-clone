"use client";

import { useState } from "react";
import SignInCard from "@/components/SignInCard";
import { formatCount } from "@/lib/format";
import type { Reaction } from "@/lib/reactions";
import { DislikeFilledIcon, DislikeIcon, LikeFilledIcon, LikeIcon } from "./icons";
import { LIKE_CARD, likeCount, likeLabel, useReaction } from "./useReaction";

type Props = { videoId: string; likes: number; showLikes: boolean; initial: Reaction; signedIn: boolean };

export default function LikeButtons({ videoId, likes, showLikes, initial, signedIn }: Props) {
  const [value, vote] = useReaction(videoId, initial);
  const [card, setCard] = useState<{ value: 1 | -1; at: HTMLElement } | null>(null);
  const count = likeCount(likes, initial, value);

  const react = (v: 1 | -1, at: HTMLElement) => {
    if (signedIn) vote(v);
    else setCard(card?.value === v ? null : { value: v, at });
  };

  return (
    <div className="flex h-10 shrink-0 items-center rounded-full bg-chip text-sm font-medium">
      <button
        aria-label={likeLabel(showLikes, count)}
        aria-pressed={value === 1}
        className="flex h-full items-center rounded-l-full px-4 hover:bg-chip-hover active:bg-press"
        onClick={(e) => react(1, e.currentTarget)}
      >
        {value === 1 ? <LikeFilledIcon className="size-6" /> : <LikeIcon className="size-6" />}
        {showLikes ? count > 0 && <span className="ml-1.5">{formatCount(count)}</span> : <span className="ml-1.5">Like</span>}
      </button>
      <span className="h-6 w-px bg-divider" />
      <button
        aria-label="Dislike this video"
        aria-pressed={value === -1}
        className="flex h-full items-center rounded-r-full px-4 hover:bg-chip-hover active:bg-press"
        onClick={(e) => react(-1, e.currentTarget)}
      >
        {value === -1 ? <DislikeFilledIcon className="size-6" /> : <DislikeIcon className="size-6" />}
      </button>
      {card && (
        <SignInCard
          anchor={card.at}
          title={LIKE_CARD[card.value]}
          text="Sign in to make your opinion count."
          onClose={() => setCard(null)}
        />
      )}
    </div>
  );
}
