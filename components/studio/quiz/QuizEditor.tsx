"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/icons";
import { openFeedback } from "@/components/shell/FeedbackPanel";
import { VolumeHighIcon, VolumeMutedIcon } from "@/components/player/icons";
import { FeedbackIcon } from "@/components/shorts/icons";
import { toast } from "@/components/Toast";
import { loadTimeline, saveQuizzes } from "@/lib/actions/quizzes";
import { complete, MAX_QUIZZES, type Quiz, type SavedQuiz } from "@/lib/quizTypes";
import type { Storyboard } from "@/lib/videos";
import { useHls } from "../EditorParts";
import StudioDialog from "../StudioDialog";
import ClockInput from "./ClockInput";
import { QuizIcon, RedoIcon, Skip, UndoIcon, ZoomInIcon, ZoomOutIcon } from "./icons";
import QuizForm from "./QuizForm";
import Timeline from "./Timeline";

const ZOOMS = [1, 2, 4, 8, 16];
const pill = "flex h-9 items-center gap-2 rounded-full bg-chip px-4 text-[13px] font-medium enabled:hover:bg-chip-hover disabled:text-muted";
const black = "h-9 rounded-full bg-cta px-4 text-[13px] font-medium text-cta-text disabled:bg-chip disabled:text-muted";
const overlay = "grid size-10 place-items-center rounded-full text-white hover:bg-white/20";

const blank = (at: number): Quiz => ({ id: crypto.randomUUID(), at, question: "", answers: ["", ""], correct: 0, explanation: "" });

export default function QuizEditor({ videoId, duration, hls, saved, onClose, onSaved }: { videoId: string; duration: number; hls: string; saved: SavedQuiz[]; onClose: () => void; onSaved: () => void }) {
  const max = Math.max(0, duration - 1);
  const [steps, setSteps] = useState<{ list: Quiz[][]; at: number; typing: string | null }>({ list: [saved], at: 0, typing: null });
  const [open, setOpen] = useState<string | null>(saved[0]?.id ?? null);
  const [timeline, setTimeline] = useState<{ storyboard: Storyboard | null; audio: string | null }>({ storyboard: null, audio: null });
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [zoom, setZoom] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  useHls(videoRef, hls, 0);

  useEffect(() => {
    loadTimeline(videoId).then(setTimeline, () => {});
  }, [videoId]);

  const quizzes = steps.list[steps.at];
  const votes = new Map(saved.map((q) => [q.id, q.votes]));
  const added = quizzes.filter((q) => !votes.has(q.id));
  const removed = saved.filter((s) => !quizzes.some((q) => q.id === s.id)).map((s) => s.id);
  const ready = (added.length > 0 || removed.length > 0) && added.every(complete);

  const change = (next: (list: Quiz[]) => Quiz[], typing: string | null = null) =>
    setSteps((s) => {
      const list = next(s.list[s.at]);
      if (typing && typing === s.typing) return { ...s, list: [...s.list.slice(0, s.at), list] };
      return { list: [...s.list.slice(0, s.at + 1), list], at: s.at + 1, typing };
    });
  const update = (id: string, patch: Partial<Quiz>, typing: string | null = null) => change((list) => list.map((q) => (q.id === id ? { ...q, ...patch } : q)), typing);
  const step = (by: number) => setSteps((s) => ({ ...s, at: Math.min(s.list.length - 1, Math.max(0, s.at + by)), typing: null }));

  const seek = (t: number) => {
    const to = Math.min(duration, Math.max(0, t));
    if (videoRef.current) videoRef.current.currentTime = to;
    setTime(to);
  };
  const toggle = () => {
    const video = videoRef.current;
    if (video?.paused) video.play().catch(() => {});
    else video?.pause();
  };
  const add = () => {
    const quiz = blank(Math.min(max, time));
    change((list) => [...list, quiz]);
    setOpen(quiz.id);
  };
  const pick = (quiz: Quiz) => {
    setOpen(quiz.id);
    seek(quiz.at);
  };

  const save = async () => {
    setSaving(true);
    const result = await saveQuizzes(videoId, added, removed).catch(() => ({ error: "Something went wrong" }));
    setSaving(false);
    setConfirming(false);
    if ("error" in result) return toast(result.error ?? "Couldn't save");
    toast("Quizzes saved");
    onSaved();
  };

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      if (confirming) setConfirming(false);
      else onClose();
      return;
    }
    const typing = (e.target as HTMLElement).closest("input:not([type='range']), textarea");
    if (typing || confirming) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      step(e.shiftKey ? 1 : -1);
    } else if (e.key === " " && !(e.target as HTMLElement).closest("button")) {
      e.preventDefault();
      toggle();
    }
  });
  useEffect(() => {
    dialog.current?.focus();
    const listen = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", listen, true);
    return () => window.removeEventListener("keydown", listen, true);
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-[2200] flex items-center justify-center bg-scrim p-4 text-sm">
      <div ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Quizzes" className="flex max-h-full w-[960px] max-w-full flex-col overflow-hidden rounded-2xl bg-studio-card outline-none">
        <div className="flex h-[60px] shrink-0 items-center gap-3 border-b border-studio-border pr-6 pl-4">
          <QuizIcon />
          <h2 className="ml-1 flex-1 text-xl font-medium">Quizzes</h2>
          <button aria-label="Send feedback" onClick={openFeedback} className="grid size-10 place-items-center rounded-full hover:bg-hover">
            <FeedbackIcon className="size-6" />
          </button>
          <button onClick={onClose} className={pill}>
            Discard changes
          </button>
          <button disabled={!ready || saving} onClick={() => (added.length ? setConfirming(true) : save())} className={black}>
            Save
          </button>
        </div>
        <div className="flex min-h-0 flex-[0_1_376px] max-[760px]:flex-col-reverse max-[760px]:overflow-y-auto">
          <div className="flex min-h-0 w-1/2 flex-col border-r border-studio-border max-[760px]:w-full">
            <div className="shrink-0 px-5 py-[11px]">
              <button disabled={quizzes.length >= MAX_QUIZZES} onClick={add} className={`${pill} pl-3`}>
                <Icon name="add" />
                Add quiz
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {quizzes.map((q, i) => (
                <QuizForm
                  key={q.id}
                  quiz={q}
                  index={i}
                  votes={votes.get(q.id) ?? null}
                  open={open === q.id}
                  max={max}
                  onToggle={() => (open === q.id ? setOpen(null) : pick(q))}
                  onChange={(patch, typing) => {
                    update(q.id, patch, typing ? `${q.id}:${Object.keys(patch)}` : null);
                    if (patch.at !== undefined) seek(patch.at);
                  }}
                  onDelete={() => change((list) => list.filter((x) => x.id !== q.id))}
                />
              ))}
            </div>
          </div>
          <div className="flex w-1/2 items-center bg-studio-bg max-[760px]:w-full">
            <div className="relative aspect-video w-full bg-black">
              <video
                ref={videoRef}
                playsInline
                muted={muted}
                onClick={toggle}
                onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                className="absolute inset-0 size-full object-contain"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/60 to-transparent" />
              <div className="absolute bottom-0 left-1.5 flex">
                <button aria-label={playing ? "Pause" : "Play"} onClick={toggle} className={overlay}>
                  <Icon name={playing ? "pause" : "playSmall"} />
                </button>
                <button aria-label="Back 10 seconds" onClick={() => seek(time - 10)} className={overlay}>
                  <Skip back />
                </button>
                <button aria-label="Forward 10 seconds" onClick={() => seek(time + 10)} className={overlay}>
                  <Skip />
                </button>
                <button aria-label={muted ? "Unmute" : "Mute"} onClick={() => setMuted((m) => !m)} className={overlay}>
                  {muted ? <VolumeMutedIcon className="size-6" /> : <VolumeHighIcon className="size-6" />}
                </button>
              </div>
            </div>
          </div>
        </div>
        <div className="shrink-0 border-t border-studio-border">
          <div className="flex h-[52px] items-center gap-2 pr-8 pl-6">
            <ClockInput label="Current time" value={time} max={duration} onChange={seek} />
            <button disabled={steps.at === 0} onClick={() => step(-1)} className={`${pill} pl-3`}>
              <UndoIcon size={22} />
              Undo
            </button>
            <button disabled={steps.at === steps.list.length - 1} onClick={() => step(1)} className={`${pill} pl-3`}>
              <RedoIcon size={22} />
              Redo
            </button>
            <span className="flex-1" />
            <button aria-label="Zoom out" disabled={!zoom} onClick={() => setZoom((z) => z - 1)} className="grid size-9 place-items-center rounded-full enabled:hover:bg-hover disabled:text-muted">
              <ZoomOutIcon />
            </button>
            <input aria-label="Zoom" type="range" min={0} max={ZOOMS.length - 1} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="h-1 w-[146px] cursor-pointer accent-text" />
            <button aria-label="Zoom in" disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom((z) => z + 1)} className="grid size-9 place-items-center rounded-full enabled:hover:bg-hover disabled:text-muted">
              <ZoomInIcon />
            </button>
          </div>
          <Timeline
            duration={duration}
            time={time}
            zoom={ZOOMS[zoom]}
            quizzes={quizzes}
            open={open}
            locked={(id) => votes.has(id)}
            storyboard={timeline.storyboard}
            audio={timeline.audio}
            onSeek={seek}
            onPick={(id) => pick(quizzes.find((q) => q.id === id)!)}
            onMove={(id, at, first) => {
              const to = Math.min(max, at);
              if (first) setSteps((s) => ({ ...s, typing: null }));
              update(id, { at: to }, `${id}:drag`);
              seek(to);
            }}
          />
        </div>
      </div>
      {confirming && (
        <StudioDialog
          title={added.length === 1 ? "Save quiz?" : "Save quizzes?"}
          width={440}
          onClose={() => setConfirming(false)}
          actions={
            <>
              <button onClick={() => setConfirming(false)} className={pill}>
                Cancel
              </button>
              <button disabled={saving} onClick={save} className={black}>
                Save
              </button>
            </>
          }
        >
          <p>Quizzes can&apos;t be edited once they&apos;ve been saved. To change a quiz after that, delete it and create it again.</p>
        </StudioDialog>
      )}
    </div>,
    document.body,
  );
}
