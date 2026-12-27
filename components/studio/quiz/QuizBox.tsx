"use client";

import { useCallback, useEffect, useState } from "react";
import { loadQuizzes } from "@/lib/actions/quizzes";
import type { SavedQuiz } from "@/lib/quizTypes";
import { ExtraBox } from "../VideoExtras";
import QuizEditor from "./QuizEditor";

export default function QuizBox({ videoId, duration, hls }: { videoId: string; duration: number; hls: string }) {
  const [saved, setSaved] = useState<SavedQuiz[] | null>(null);
  const [open, setOpen] = useState(false);
  const load = useCallback(() => loadQuizzes(videoId).then(setSaved, () => {}), [videoId]);
  useEffect(() => {
    load();
  }, [load]);
  return (
    <>
      <ExtraBox icon="help" label="Quizzes" onEdit={() => setOpen(true)} />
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
