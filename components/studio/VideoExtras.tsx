"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { MIN_DURATION } from "@/lib/endscreenLayout";
import EditorDialog from "./editor/EditorDialog";

function ExtraBox({ icon, label, blocked, onEdit }: { icon: IconName; label: string; blocked?: string; onEdit: () => void }) {
  return (
    <button type="button" disabled={Boolean(blocked)} title={blocked} aria-label={`Edit ${label.toLowerCase()}`} onClick={onEdit} className="flex h-12 w-full items-center gap-3 rounded-lg border border-studio-border px-3 text-left text-base enabled:hover:bg-hover disabled:text-muted">
      <Icon name={icon} />
      <span className="flex-1">{label}</span>
      <Icon name="edit" />
    </button>
  );
}

export default function VideoExtras({ videoId, duration }: { videoId: string; duration: number }) {
  const router = useRouter();
  const [open, setOpen] = useState<"end" | "cards" | "quizzes" | null>(null);
  const close = () => setOpen(null);
  return (
    <>
      <ExtraBox icon="endScreen" label="End screen" blocked={duration < MIN_DURATION ? "Your video must be at least 25 seconds long" : undefined} onEdit={() => setOpen("end")} />
      <ExtraBox icon="info" label="Cards" onEdit={() => setOpen("cards")} />
      <ExtraBox icon="quiz" label="Quizzes" onEdit={() => setOpen("quizzes")} />
      {open && (
        <EditorDialog
          tool={open}
          videoId={videoId}
          onClose={close}
          onSaved={() => {
            close();
            router.refresh();
          }}
        />
      )}
    </>
  );
}
