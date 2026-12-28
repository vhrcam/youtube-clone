"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { QuizIcon } from "@/components/studio/editor/icons";
import { answerQuiz } from "@/lib/actions/quizzes";
import type { QuizResult, ShownQuiz } from "@/lib/quizTypes";

const SHOW = 15;
const LINGER = 10;
const GREEN = "#2ba640";
const RED = "#ff4e45";

export default function Quizzes({ quizzes, time, size }: { quizzes: ShownQuiz[]; time: number; size: { w: number; h: number } }) {
  const [closed, setClosed] = useState<string[]>([]);
  const [results, setResults] = useState<Record<string, QuizResult>>({});
  const [until, setUntil] = useState<Record<string, number>>({});
  const [hover, setHover] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);

  const quiz = quizzes.findLast((q) => time >= q.at && !closed.includes(q.id) && (hover === q.id || time < (until[q.id] ?? q.at + SHOW)));
  if (!quiz) return null;
  const result = results[quiz.id] ?? quiz.result;
  const total = result?.votes.reduce((sum, n) => sum + n, 0) ?? 0;

  const answer = async (choice: number) => {
    setBusy(choice);
    const next = await answerQuiz(quiz.id, choice).catch(() => null);
    setBusy(null);
    if (!next) return;
    setResults((r) => ({ ...r, [quiz.id]: next }));
    setUntil((u) => ({ ...u, [quiz.id]: time + LINGER + next.explanation.length / 15 }));
  };

  const small = size.w < 560;
  return (
    <div
      role="group"
      aria-label="Quiz"
      onPointerEnter={() => setHover(quiz.id)}
      onPointerLeave={() => setHover(null)}
      className={`absolute z-[25] flex flex-col overflow-hidden rounded-xl bg-[rgba(28,28,28,0.94)] text-white ${small ? "inset-x-2 top-2" : "top-[60px] right-3 w-[320px]"}`}
      style={{ maxHeight: size.h - (small ? 16 : 140) }}
    >
      <div className="flex shrink-0 items-center gap-2 pt-1.5 pr-1.5 pl-4">
        <QuizIcon size={20} />
        <span className="flex-1 text-sm font-medium">Quiz</span>
        <button aria-label="Close quiz" className="grid size-9 place-items-center rounded-full hover:bg-white/10" onClick={() => setClosed((c) => [...c, quiz.id])}>
          <Icon name="close" size={20} />
        </button>
      </div>
      <div className="min-h-0 overflow-y-auto px-4 pt-1 pb-4">
        <p translate="no" className="text-base leading-[22px] font-medium break-words">{quiz.question}</p>
        <div className="mt-3 space-y-2">
          {quiz.answers.map((text, i) => {
            const share = total ? Math.round((result!.votes[i] / total) * 100) : 0;
            const mark = !result ? null : result.correct === i ? GREEN : result.choice === i ? RED : null;
            return (
              <button
                key={i}
                aria-pressed={result?.choice === i}
                disabled={Boolean(result) || busy !== null}
                onClick={() => answer(i)}
                className={`relative flex min-h-10 w-full items-center overflow-hidden rounded-lg border border-white/30 px-3 py-2 text-left text-sm leading-5 enabled:hover:bg-white/10 ${busy === i ? "bg-white/10" : ""}`}
                style={mark ? { borderColor: mark } : undefined}
              >
                {result && <span className="absolute inset-y-0 left-0 bg-white/15" style={{ width: `${share}%`, ...(mark && { background: `${mark}4d` }) }} />}
                {mark && (
                  <span className="relative mr-1.5 shrink-0" style={{ color: mark }}>
                    <Icon name={mark === GREEN ? "check" : "close"} size={20} />
                  </span>
                )}
                <span translate="no" className="relative min-w-0 flex-1 break-words">{text}</span>
                {result && <span className="relative shrink-0 pl-3">{share}%</span>}
              </button>
            );
          })}
        </div>
        {result && (
          <p aria-live="polite" className="sr-only">
            {result.choice === result.correct ? "Correct" : `Incorrect. The correct answer is ${quiz.answers[result.correct]}`}
          </p>
        )}
        {result?.explanation && (
          <div className="mt-3 rounded-lg bg-white/10 p-3 text-sm leading-5">
            <p className="font-medium">Explanation</p>
            <p translate="no" className="mt-1 break-words whitespace-pre-line text-white/80">{result.explanation}</p>
          </div>
        )}
      </div>
    </div>
  );
}
