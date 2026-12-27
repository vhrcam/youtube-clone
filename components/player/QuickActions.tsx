"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { openReport } from "@/components/shell/ReportDialog";
import SignInCard from "@/components/SignInCard";
import { openSave, openShare } from "@/components/watch/events";
import { ChatIcon, DislikeFilledIcon, DislikeIcon, LikeFilledIcon, LikeIcon, MoreIcon, SaveIcon, ShareIcon } from "@/components/watch/icons";
import { LIKE_CARD, likeCount, likeLabel, useReaction } from "@/components/watch/useReaction";
import { mediaTime, playerStore, type QuickInfo, setChatHidden, setComments } from "./store";

type Card = { at: HTMLElement; title: string; text: string };

const button = "grid h-8 place-items-center rounded-2xl hover:bg-white/10 active:bg-white/20";

export default function QuickActions({ videoId, kids, info, enabled, show }: { videoId: string; kids?: boolean; info: QuickInfo; enabled: boolean; show: boolean }) {
  const [value, react] = useReaction(videoId, info.reaction);
  const chatOpen = useSyncExternalStore(playerStore.subscribe, () => !playerStore.get().chatHidden && !playerStore.get().comments, () => true);
  const [card, setCard] = useState<Card | null>(null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  if (!enabled) return null;

  const ask = (at: HTMLElement, title: string, text: string) => setCard(card?.title === title ? null : { at, title, text });
  const vote = (v: 1 | -1, at: HTMLElement) => (info.signedIn ? react(v) : ask(at, LIKE_CARD[v], "Sign in to make your opinion count."));

  return (
    <>
      <div
        className={`absolute right-3 bottom-20 z-20 flex h-10 items-center rounded-[28px] bg-black/30 p-1 transition-opacity duration-200 ${show || open || card ? "" : "pointer-events-none opacity-0"}`}
      >
        <button
          aria-label={likeLabel(info.showLikes, likeCount(info.likes, info.reaction, value))}
          aria-pressed={value === 1}
          className={`${button} w-8`}
          onClick={(e) => vote(1, e.currentTarget)}
        >
          {value === 1 ? <LikeFilledIcon className="size-6" /> : <LikeIcon className="size-6" />}
        </button>
        <button aria-label="Dislike this video" aria-pressed={value === -1} className={`${button} w-12`} onClick={(e) => vote(-1, e.currentTarget)}>
          {value === -1 ? <DislikeFilledIcon className="size-6" /> : <DislikeIcon className="size-6" />}
        </button>
        {info.chat && (
          <button
            aria-label={chatOpen ? "Hide chat" : "Live chat"}
            className={`${button} w-12`}
            onClick={() => {
              setChatHidden(chatOpen);
              setComments(false);
            }}
          >
            <ChatIcon className="size-6" />
          </button>
        )}
        {info.comments && (
          <button aria-label="Comments" className={`${button} w-12`} onClick={() => setComments(true)}>
            <Icon name="comment" />
          </button>
        )}
        <button aria-label="Share" className={`${button} w-12`} onClick={() => openShare(videoId, Math.floor(mediaTime()))}>
          <ShareIcon className="size-6" />
        </button>
        <div ref={ref} className="relative">
          <button aria-label="More actions" aria-haspopup="menu" aria-expanded={open} className={`${button} w-12`} onClick={() => setOpen(!open)}>
            <MoreIcon className="size-6" />
          </button>
          {open && (
            <MenuPanel className="top-0 right-full w-max min-w-[130px] text-text">
              <MenuItem
                icon={<SaveIcon className="size-6" />}
                onClick={() => {
                  close();
                  if (info.signedIn) openSave(videoId, kids);
                  else ask(ref.current!, "Want to watch this again later?", "Sign in to add this video to a playlist.");
                }}
              >
                Save
              </MenuItem>
              <MenuItem
                icon={<Icon name="flag" />}
                onClick={() => {
                  close();
                  openReport({ videoId });
                }}
              >
                Report
              </MenuItem>
            </MenuPanel>
          )}
        </div>
      </div>
      {card && <SignInCard anchor={card.at} title={card.title} text={card.text} onClose={() => setCard(null)} />}
    </>
  );
}
