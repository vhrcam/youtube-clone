"use client";

import { type MouseEvent, type ReactNode, useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import SignInCard from "@/components/SignInCard";
import { openSave, shareShort } from "@/components/watch/events";
import { SaveFilledIcon, SaveIcon, ShareIcon } from "@/components/watch/icons";
import { formatCount } from "@/lib/format";
import type { Reaction } from "@/lib/reactions";
import type { Short } from "@/lib/shorts";
import { CommentIcon, HeartFilledIcon, HeartIcon, RemixIcon } from "./icons";
import TrackArt from "./TrackArt";

type ActionProps = { label: string; text: string; pressed?: boolean; disabled?: boolean; onClick?: (e: MouseEvent<HTMLElement>) => void; children: ReactNode };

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

type Props = { short: Short; overlay: boolean; signedIn: boolean; reaction: Reaction; likes: number; onLike: () => void; comments: number; onComments: () => void; onSource: () => void };

export default function ActionBar({ short, overlay, signedIn, reaction, likes, onLike, comments, onComments, onSource }: Props) {
  const [saved, setSaved] = useState(short.saved);
  const [card, setCard] = useState<{ for: "like" | "save"; at: HTMLElement } | null>(null);

  useEffect(() => {
    const onSaved = (e: Event) => {
      const detail = (e as CustomEvent<{ videoId: string; saved: boolean }>).detail;
      if (detail.videoId === short.id) setSaved(detail.saved);
    };
    window.addEventListener("yt:saved", onSaved);
    return () => window.removeEventListener("yt:saved", onSaved);
  }, [short.id]);

  const ask = (action: "like" | "save", e: MouseEvent<HTMLElement>) => setCard(card?.for === action ? null : { for: action, at: e.currentTarget.parentElement! });

  return (
    <div
      className={`flex w-12 shrink-0 flex-col items-center pb-2 ${overlay ? "absolute right-3 bottom-2 text-white [--chip-hover:rgba(0,0,0,0.5)] [--chip:rgba(0,0,0,0.3)]" : "ml-3 self-end"}`}
    >
      <Action label={short.showLikes ? `like this video along with ${likes.toLocaleString("en-US")} other people` : "I like this"} text={short.showLikes && likes > 0 ? formatCount(likes) : "Like"} pressed={reaction === 1} onClick={(e) => (signedIn ? onLike() : ask("like", e))}>
        {reaction === 1 ? <HeartFilledIcon className="size-6" /> : <HeartIcon className="size-6" />}
      </Action>
      {!short.kids && (
        <Action label={short.commentsMode === "off" ? "Comments are turned off" : `View ${comments.toLocaleString("en-US")} comments`} text={short.commentsMode === "off" ? "Comments" : formatCount(comments)} onClick={onComments}>
          <CommentIcon className="size-6" />
        </Action>
      )}
      <Action label="Save" text="Save" pressed={saved} onClick={(e) => (signedIn ? openSave(short.id, short.kids) : ask("save", e))}>
        {saved ? <SaveFilledIcon className="size-6" /> : <SaveIcon className="size-6" />}
      </Action>
      <Action label="Share" text="Share" onClick={() => shareShort(short.id)}>
        <ShareIcon className="size-6" />
      </Action>
      <Action label="Remix" text="Remix" disabled>
        <RemixIcon className="size-6" />
      </Action>
      <button aria-label="See more videos using this sound" className="block size-10 overflow-hidden rounded-md" onClick={onSource}>
        {short.track ? <TrackArt icon={24} className="size-10" /> : <Avatar src={short.channel.avatar} name={short.channel.name} size={40} className="scale-[1.42]" />}
      </button>
      {card && (
        <SignInCard
          anchor={card.at}
          title={card.for === "like" ? "Like this video?" : "Want to watch this again later?"}
          text={card.for === "like" ? "Sign in to make your opinion count." : "Sign in to add this video to a playlist."}
          onClose={() => setCard(null)}
        />
      )}
    </div>
  );
}
