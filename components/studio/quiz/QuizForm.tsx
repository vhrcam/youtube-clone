"use client";

import { Icon } from "@/components/icons";
import { ANSWER_MAX, EXPLANATION_MAX, MAX_ANSWERS, MIN_ANSWERS, QUESTION_MAX, type Quiz } from "@/lib/quizTypes";
import ClockInput from "./ClockInput";

const field = "rounded-[10px] border border-studio-border bg-transparent focus-within:border-text focus-within:ring-1 focus-within:ring-text";
const counter = "hidden shrink-0 text-xs text-muted tabular-nums group-focus-within:block";

export default function QuizForm({
  quiz,
  index,
  votes,
  open,
  max,
  onToggle,
  onChange,
  onDelete,
}: {
  quiz: Quiz;
  index: number;
  votes: number[] | null;
  open: boolean;
  max: number;
  onToggle: () => void;
  onChange: (patch: Partial<Quiz>, typing?: boolean) => void;
  onDelete: () => void;
}) {
  const locked = votes !== null;
  const total = votes?.reduce((sum, n) => sum + n, 0) ?? 0;
  const removeAnswer = (i: number) => onChange({ answers: quiz.answers.filter((_, k) => k !== i), correct: quiz.correct > i ? quiz.correct - 1 : quiz.correct === i ? 0 : quiz.correct });

  return (
    <section aria-label={`Quiz ${index + 1}`} className="border-b border-studio-border">
      <div className={`flex h-12 items-center border-l-4 pr-[17px] pl-6 ${open ? "border-text bg-hover" : "border-transparent hover:bg-hover"}`}>
        <button aria-expanded={open} onClick={onToggle} className="h-full min-w-0 flex-1 truncate text-left text-[13px]">
          Quiz {index + 1}: {quiz.question}
        </button>
        <span className="ml-3">
          <ClockInput label="Timestamp" value={quiz.at} max={max} disabled={locked} onChange={(at) => onChange({ at })} />
        </span>
        <button aria-label={open ? "Collapse" : "Expand"} onClick={onToggle} className="ml-1.5 grid size-10 place-items-center rounded-full hover:bg-hover">
          <Icon name={open ? "chevronUp" : "chevronDown"} size={20} />
        </button>
        <button aria-label={`Delete quiz ${index + 1}`} onClick={onDelete} className="grid size-10 place-items-center rounded-full hover:bg-hover">
          <Icon name="trash" />
        </button>
      </div>
      {open && (
        <div className="px-3.5 pb-4">
          <textarea
            aria-label="Question"
            placeholder="Quiz your audience..."
            value={quiz.question}
            readOnly={locked}
            maxLength={QUESTION_MAX}
            rows={2}
            onChange={(e) => onChange({ question: e.target.value.replace(/\n/g, " ") }, true)}
            className="mt-3 block field-sizing-content min-h-10 w-full resize-none bg-transparent px-4 text-[13px] leading-5 outline-none placeholder:text-muted"
          />
          <div className="mt-3 space-y-4">
            {quiz.answers.map((answer, i) => {
              const correct = quiz.correct === i;
              return (
                <div key={i} className="flex items-center">
                  <button
                    role="radio"
                    aria-checked={correct}
                    aria-label={`Answer ${i + 1} is correct`}
                    disabled={locked}
                    onClick={() => onChange({ correct: i })}
                    className="mr-2 grid size-9 shrink-0 place-items-center rounded-full enabled:hover:bg-hover"
                  >
                    {correct ? (
                      <span className="grid size-[22px] place-items-center rounded-full bg-[#107516] text-white">
                        <Icon name="check" size={16} />
                      </span>
                    ) : (
                      <span className="size-[22px] rounded-full border-2 border-text" />
                    )}
                  </button>
                  <label className={`group flex h-12 min-w-0 flex-1 items-center gap-2 px-4 ${field}`}>
                    <input
                      aria-label={`Answer ${i + 1}`}
                      placeholder={`Answer ${i + 1}`}
                      value={answer}
                      readOnly={locked}
                      maxLength={ANSWER_MAX}
                      onChange={(e) => onChange({ answers: quiz.answers.map((a, k) => (k === i ? e.target.value : a)) }, true)}
                      className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted"
                    />
                    {locked ? (
                      <span className="shrink-0 text-xs text-muted tabular-nums">{total ? Math.round((votes[i] / total) * 100) : 0}%</span>
                    ) : (
                      <span className={counter}>{`${answer.length}/${ANSWER_MAX}`}</span>
                    )}
                  </label>
                  {!locked && (
                    <button
                      aria-label={`Delete answer ${i + 1}`}
                      disabled={quiz.answers.length <= MIN_ANSWERS}
                      onClick={() => removeAnswer(i)}
                      className="ml-2 grid size-9 shrink-0 place-items-center rounded-full enabled:hover:bg-hover disabled:text-muted disabled:opacity-60"
                    >
                      <Icon name="trash" size={22} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          {!locked && quiz.answers.length < MAX_ANSWERS && (
            <button onClick={() => onChange({ answers: [...quiz.answers, ""] })} className="mt-4 flex h-9 w-full items-center justify-center gap-2 rounded-full bg-chip text-[13px] font-medium hover:bg-chip-hover">
              <Icon name="add" />
              Add an answer
            </button>
          )}
          {(!locked || quiz.explanation) && (
            <label className={`group mt-4 block px-4 py-2.5 ${field}`}>
              <textarea
                aria-label="Explanation"
                placeholder="Add an explanation (optional)"
                value={quiz.explanation}
                readOnly={locked}
                maxLength={EXPLANATION_MAX}
                rows={2}
                onChange={(e) => onChange({ explanation: e.target.value }, true)}
                className="block field-sizing-content min-h-10 w-full resize-none bg-transparent text-[13px] leading-5 outline-none placeholder:text-muted"
              />
              <span className="block h-[18px] text-right text-xs leading-[18px] text-muted tabular-nums">{!locked && <span className="hidden group-focus-within:inline">{`${quiz.explanation.length}/${EXPLANATION_MAX}`}</span>}</span>
            </label>
          )}
          {locked && <p className="mt-3 px-1 text-xs leading-[18px] text-muted">{total === 1 ? "1 viewer answered" : `${total.toLocaleString("en-US")} viewers answered`}</p>}
        </div>
      )}
    </section>
  );
}
