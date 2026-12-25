"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { MIN_DURATION, type EndScreenElement, type InfoCard } from "@/lib/endscreenLayout";
import CardsEditor from "./CardsEditor";
import EndScreenEditor from "./EndScreenEditor";
import QuizBox from "./quiz/QuizBox";

function ExtraBox({ label, text, disabled = false, onEdit }: { label: string; text: string; disabled?: boolean; onEdit: () => void }) {
  return (
    <div className="flex items-center gap-3 rounded border border-studio-border py-2 pr-1 pl-3">
      <div className="min-w-0 flex-1">
        <p className="text-[15px]">{label}</p>
        <p className="text-xs text-muted">{text}</p>
      </div>
      <button disabled={disabled} onClick={onEdit} aria-label={`Edit ${label.toLowerCase()}`} className="flex size-10 items-center justify-center rounded-full hover:bg-hover disabled:text-muted disabled:hover:bg-transparent">
        <Icon name="edit" />
      </button>
    </div>
  );
}

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export default function VideoExtras({
  videoId,
  duration,
  hls,
  endScreen,
  cards,
  titles,
}: {
  videoId: string;
  duration: number;
  hls: string;
  endScreen: EndScreenElement[];
  cards: InfoCard[];
  titles: Record<string, string>;
}) {
  const [open, setOpen] = useState<"end" | "cards" | null>(null);
  const tooShort = duration < MIN_DURATION;
  return (
    <>
      <ExtraBox
        label="End screen"
        text={tooShort ? "Your video must be at least 25 seconds long" : endScreen.length ? count(endScreen.length, "element") : "Promote related content at the end of your video"}
        disabled={tooShort}
        onEdit={() => setOpen("end")}
      />
      <ExtraBox label="Cards" text={cards.length ? count(cards.length, "card") : "Promote related content during your video"} onEdit={() => setOpen("cards")} />
      <QuizBox videoId={videoId} duration={duration} hls={hls} />
      {open === "end" && <EndScreenEditor videoId={videoId} duration={duration} hls={hls} initial={endScreen} onClose={() => setOpen(null)} />}
      {open === "cards" && <CardsEditor videoId={videoId} duration={duration} hls={hls} initial={cards} titles={titles} onClose={() => setOpen(null)} />}
    </>
  );
}
