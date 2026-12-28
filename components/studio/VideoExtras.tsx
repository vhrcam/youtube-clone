"use client";

import { useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { type EndScreenElement, type InfoCard, MIN_DURATION } from "@/lib/endscreenLayout";
import CardsEditor from "./CardsEditor";
import EndScreenEditor from "./EndScreenEditor";
import EditorDialog from "./editor/EditorDialog";

export function ExtraBox({ icon, label, blocked, onEdit }: { icon: IconName; label: string; blocked?: string; onEdit: () => void }) {
  return (
    <button type="button" disabled={Boolean(blocked)} title={blocked} aria-label={`Edit ${label.toLowerCase()}`} onClick={onEdit} className="flex h-12 w-full items-center gap-3 rounded-lg border border-studio-border px-3 text-left text-base enabled:hover:bg-hover disabled:text-muted">
      <Icon name={icon} />
      <span className="flex-1">{label}</span>
      <Icon name="edit" />
    </button>
  );
}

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
  const [open, setOpen] = useState<"end" | "cards" | "quizzes" | null>(null);
  return (
    <>
      <ExtraBox icon="endScreen" label="End screen" blocked={duration < MIN_DURATION ? "Your video must be at least 25 seconds long" : undefined} onEdit={() => setOpen("end")} />
      <ExtraBox icon="info" label="Cards" onEdit={() => setOpen("cards")} />
      <ExtraBox icon="quiz" label="Quizzes" onEdit={() => setOpen("quizzes")} />
      {open === "end" && <EndScreenEditor videoId={videoId} duration={duration} hls={hls} initial={endScreen} onClose={() => setOpen(null)} />}
      {open === "cards" && <CardsEditor videoId={videoId} duration={duration} hls={hls} initial={cards} titles={titles} onClose={() => setOpen(null)} />}
      {open === "quizzes" && <EditorDialog tool="quizzes" videoId={videoId} onClose={() => setOpen(null)} onSaved={() => setOpen(null)} />}
    </>
  );
}
