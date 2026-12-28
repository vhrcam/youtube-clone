"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { saveQuizzes } from "@/lib/actions/quizzes";
import { complete, MAX_QUIZZES, type Quiz, type SavedQuiz } from "@/lib/quizTypes";
import StudioDialog from "../StudioDialog";
import { primary, secondary } from "../styles";
import { Actions, Panel, Slot, useEditor } from "./context";
import { QuizIcon } from "./icons";
import QuizForm from "./QuizForm";
import { Flag, Lane } from "./Timeline";
import { UndoRedo, useHistory } from "./useHistory";

export default function Quizzes({ saved, onClose, onSaved }: { saved: SavedQuiz[]; onClose: () => void; onSaved: () => void }) {
  const { video, player, seek } = useEditor();
  const max = Math.max(0, video.duration - 1);
  const { value: quizzes, change, steps } = useHistory<Quiz[]>(saved);
  const [open, setOpen] = useState<string | null>(saved[0]?.id ?? null);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);

  const votes = new Map(saved.map((q) => [q.id, q.votes]));
  const added = quizzes.filter((q) => !votes.has(q.id));
  const removed = saved.filter((s) => !quizzes.some((q) => q.id === s.id)).map((s) => s.id);
  const ready = (added.length > 0 || removed.length > 0) && added.every(complete);

  const update = (id: string, patch: Partial<Quiz>, tag: string | null) => {
    change((list) => list.map((q) => (q.id === id ? { ...q, ...patch } : q)), tag);
    if (patch.at !== undefined) seek(patch.at);
  };
  const add = () => {
    const quiz: Quiz = { id: crypto.randomUUID(), at: Math.min(max, player.current!.currentTime), question: "", answers: ["", ""], correct: 0, explanation: "" };
    change((list) => [...list, quiz]);
    setOpen(quiz.id);
  };
  const pick = (quiz: Quiz) => {
    setOpen(quiz.id);
    seek(quiz.at);
  };
  const save = async () => {
    setSaving(true);
    const result = await saveQuizzes(video.id, added, removed).catch(() => ({ error: "Something went wrong" }));
    setSaving(false);
    setConfirming(false);
    if ("error" in result) return toast(result.error ?? "Couldn't save");
    toast("Quizzes saved");
    onSaved();
  };

  return (
    <>
      <Actions ready={ready} saving={saving} onBack={onClose} onSave={() => (added.length ? setConfirming(true) : save())} />
      <Slot name="steps">
        <UndoRedo steps={steps} />
      </Slot>
      <Panel
        top={
          <button type="button" disabled={quizzes.length >= MAX_QUIZZES} onClick={add} className={secondary}>
            <Icon name="add" />
            Add quiz
          </button>
        }
      >
        {quizzes.map((q, i) => (
          <QuizForm
            key={q.id}
            quiz={q}
            index={i}
            votes={votes.get(q.id) ?? null}
            open={open === q.id}
            max={max}
            onToggle={() => (open === q.id ? setOpen(null) : pick(q))}
            onChange={(patch, field) => update(q.id, patch, field ? `${q.id}:${field}` : null)}
            onDelete={() => change((list) => list.filter((x) => x.id !== q.id))}
          />
        ))}
      </Panel>
      <Slot name="lanes">
        <Lane icon={<QuizIcon />} active>
          {quizzes.map((q, i) => (
            <Flag key={q.id} label={`Quiz ${i + 1}`} at={q.at} max={max} selected={open === q.id} onPick={() => pick(q)} onChange={votes.has(q.id) ? undefined : (at, tag) => update(q.id, { at }, tag)} />
          ))}
        </Lane>
      </Slot>
      {confirming && (
        <StudioDialog
          title={added.length === 1 ? "Save quiz?" : "Save quizzes?"}
          width={440}
          onClose={() => setConfirming(false)}
          actions={
            <>
              <button type="button" onClick={() => setConfirming(false)} className={secondary}>
                Cancel
              </button>
              <button type="button" disabled={saving} onClick={save} className={primary}>
                Save
              </button>
            </>
          }
        >
          <p>Quizzes can&apos;t be edited once they&apos;ve been saved. To change a quiz after that, delete it and create it again.</p>
        </StudioDialog>
      )}
    </>
  );
}
