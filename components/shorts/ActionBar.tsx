"use client";

import Link from "next/link";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import { useDismiss } from "@/components/Menu";
import SignInCard from "@/components/SignInCard";
import { openSave, shareShort } from "@/components/watch/events";
import { SaveFilledIcon, SaveIcon, ShareIcon } from "@/components/watch/icons";
import { reactToVideo } from "@/lib/actions/watch";
import { formatCount } from "@/lib/format";
import type { Reaction } from "@/lib/reactions";
import type { Short } from "@/lib/shorts";
import { CommentIcon, HeartFilledIcon, HeartIcon, RemixIcon } from "./icons";

type ActionProps = { label: string; text: string; pressed?: boolean; disabled?: boolean; onClick?: () => void; children: ReactNode };

function Action({ label, text, pressed, disabled, onClick, children }: ActionProps) {
  return (
    <div className="mb-2 flex flex-col items-center">
      <button
        aria-label={label}
        aria-pressed={pressed}
        disabled={disabled}
        className="grid size-12 place-items-center rounded-full bg-chip enabled:hover:bg-chip-hover enabled:active:bg-press disabled:cursor-default disabled:[&>svg]:opacity-30"
        onClick={onClick}
      >
        {children}
      </button>
      <span className="mt-1 text-xs leading-[18px]">{text}</span>
    </div>
  );
}

type Props = { short: Short; signedIn: boolean; comments: number; onComments: () => void };

export default function ActionBar({ short, signedIn, comments, onComments }: Props) {
  const [reaction, setReaction] = useState<Reaction>(short.reaction);
  const [saved, setSaved] = useState(short.saved);
  const [card, setCard] = useState<"like" | "save" | null>(null);
  const close = useCallback(() => setCard(null), []);
  const ref = useDismiss<HTMLDivElement>(card !== null, close);
  const likes = short.likes - (short.reaction === 1 ? 1 : 0) + (reaction === 1 ? 1 : 0);

  useEffect(() => {
    const onSaved = (e: Event) => {
      const detail = (e as CustomEvent<{ videoId: string; saved: boolean }>).detail;
      if (detail.videoId === short.id) setSaved(detail.saved);
    };
    window.addEventListener("yt:saved", onSaved);
    return () => window.removeEventListener("yt:saved", onSaved);
  }, [short.id]);

  const like = () => {
    if (!signedIn) return setCard(card === "like" ? null : "like");
    const next = reaction === 1 ? 0 : 1;
    setReaction(next);
    reactToVideo(short.id, next).catch(() => setReaction(reaction));
  };

  const save = () => {
    if (!signedIn) return setCard(card === "save" ? null : "save");
    openSave(short.id);
  };

  return (
    <div ref={ref} className="relative ml-3 flex w-12 shrink-0 flex-col items-center self-end pb-2">
      <Action label={`like this video along with ${likes.toLocaleString("en-US")} other people`} text={short.showLikes && likes > 0 ? formatCount(likes) : "Like"} pressed={reaction === 1} onClick={like}>
        {reaction === 1 ? <HeartFilledIcon className="size-6" /> : <HeartIcon className="size-6" />}
      </Action>
      <Action label={short.commentsMode === "off" ? "Comments are turned off" : `View ${comments.toLocaleString("en-US")} comments`} text={short.commentsMode === "off" ? "Comments" : formatCount(comments)} onClick={onComments}>
        <CommentIcon className="size-6" />
      </Action>
      <Action label="Save" text="Save" pressed={saved} onClick={save}>
        {saved ? <SaveFilledIcon className="size-6" /> : <SaveIcon className="size-6" />}
      </Action>
      <Action label="Share" text="Share" onClick={() => shareShort(short.id)}>
        <ShareIcon className="size-6" />
      </Action>
      <Action label="Remix" text="Remix" disabled>
        <RemixIcon className="size-6" />
      </Action>
      <Link href={`/@${short.channel.handle}/shorts`} aria-label="See more videos using this sound" className="block size-10 overflow-hidden rounded-lg">
        <Avatar src={short.channel.avatar} name={short.channel.name} size={40} className="scale-[1.42]" />
      </Link>
      {card && (
        <SignInCard
          className="absolute top-0 right-[calc(100%+12px)]"
          title={card === "like" ? "Like this video?" : "Want to watch this again later?"}
          text={card === "like" ? "Sign in to make your opinion count." : "Sign in to add this video to a playlist."}
        />
      )}
    </div>
  );
}
