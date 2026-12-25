"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { loadQuizzes } from "@/lib/actions/quizzes";
import type { SavedQuiz } from "@/lib/quizTypes";
import QuizEditor from "./QuizEditor";

export default function QuizBox({ videoId, duration, hls }: { videoId: string; duration: number; hls: string }) {
  const [saved, setSaved] = useState<SavedQuiz[] | null>(null);
  const [open, setOpen] = useState(false);
  const load = () => loadQuizzes(videoId).then(setSaved, () => {});
  useEffect(() => {
    loadQuizzes(videoId).then(setSaved, () => {});
  }, [videoId]);
  const count = saved?.length ?? 0;
  return (
    <>
      <div className="flex items-center gap-3 rounded border border-studio-border py-2 pr-1 pl-3">
        <div className="min-w-0 flex-1">
          <p className="text-[15px]">Quizzes</p>
          <p className="text-xs text-muted">{count ? `${count} ${count === 1 ? "quiz" : "quizzes"}` : "Make your videos more interactive with quizzes"}</p>
        </div>
        <button disabled={!saved} onClick={() => setOpen(true)} aria-label="Edit quizzes" className="flex size-10 items-center justify-center rounded-full hover:bg-hover disabled:text-muted disabled:hover:bg-transparent">
          <Icon name="edit" />
        </button>
      </div>
      {open && saved && (
        <QuizEditor
          videoId={videoId}
          duration={duration}
          hls={hls}
          saved={saved}
          onClose={() => setOpen(false)}
          onSaved={() => {
            setOpen(false);
            load();
          }}
        />
      )}
    </>
  );
}
