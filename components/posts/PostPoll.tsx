"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { votePoll } from "@/lib/actions/posts";
import { formatCount } from "@/lib/format";
import type { PollState } from "@/lib/posts";

const GREEN = "#2ba640";
const RED = "#cc0000";

export default function PostPoll({ postId, initial, closed, onSignIn }: { postId: string; initial: PollState; closed: boolean; onSignIn: ((at: HTMLElement) => void) | null }) {
  const [poll, setPoll] = useState(initial);
  const { quiz } = poll;
  const pictures = poll.options.some((o) => o.image);
  const revealed = quiz ? quiz.answer != null : poll.mine != null;
  const count = quiz ? `${formatCount(poll.total)} answered` : `${formatCount(poll.total)} ${poll.total === 1 ? "vote" : "votes"}`;

  const vote = async (option: number, at: HTMLElement) => {
    if (onSignIn) return onSignIn(at);
    if (closed || option === poll.mine || (quiz && poll.mine != null)) return;
    const options = poll.options.map((o, i) => ({ ...o, votes: o.votes + (i === option ? 1 : 0) - (i === poll.mine ? 1 : 0) }));
    const next = { ...poll, options, total: options.reduce((sum, o) => sum + o.votes, 0), mine: option };
    setPoll(next);
    const result = await votePoll(postId, option);
    if (result && next.quiz) setPoll({ ...next, quiz: result });
  };

  return (
    <div>
      <p className="text-xs leading-[18px] text-muted">{count}</p>
      <div className={`mt-3 flex flex-col ${pictures ? "gap-2" : "gap-3"}`}>
        {poll.options.map((o, i) => {
          const share = poll.total ? Math.round((o.votes / poll.total) * 100) : 0;
          const mine = poll.mine === i;
          const mark = !quiz || quiz.answer == null ? null : quiz.answer === i ? GREEN : mine ? RED : null;
          const fill = revealed && <span className="absolute inset-y-0 left-0 bg-chip-hover" style={{ width: `${share}%`, ...(mark && { background: `${mark}33` }) }} />;
          const percent = revealed && <span className="relative ml-auto shrink-0 pl-3 text-sm">{share}%</span>;
          const icon = mark && (
            <span className="relative mr-1.5 shrink-0" style={{ color: mark }}>
              <Icon name={mark === GREEN ? "check" : "close"} size={20} />
            </span>
          );
          const border = mark ? { borderColor: mark } : undefined;
          return (
            <button key={i} aria-pressed={mine} onClick={(e) => vote(i, e.currentTarget)} disabled={closed || Boolean(quiz && poll.mine != null)} className="group flex items-center text-left text-base leading-[22px]">
              {o.image ? (
                <span className={`flex h-[129px] w-full overflow-hidden rounded border-2 ${mine ? "border-text" : "border-outline group-enabled:group-hover:border-text"}`} style={border}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={o.image} alt="" className="h-full w-[125px] shrink-0 object-cover" />
                  <span className="relative flex min-w-0 flex-1 items-center px-[18px]">
                    {fill}
                    {icon}
                    <span translate="no" className="relative min-w-0 break-words">{o.text}</span>
                    {percent}
                  </span>
                </span>
              ) : (
                <>
                  {!quiz && (
                    <span className="-ml-2.5 grid size-9 shrink-0 place-items-center">
                      <span className="grid size-4 place-items-center rounded-full border-2 border-text">{mine && <span className="size-2 rounded-full bg-text" />}</span>
                    </span>
                  )}
                  <span
                    className={`relative flex min-h-10 min-w-0 flex-1 items-center overflow-hidden rounded border px-2 py-2 ${quiz ? "border-[#909090]" : "border-text"} ${mine ? "font-medium" : ""} group-enabled:group-hover:bg-hover`}
                    style={border}
                  >
                    {fill}
                    {icon}
                    <span translate="no" className="relative min-w-0 break-words">{o.text}</span>
                    {percent}
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>
      {quiz?.explanation && (
        <div className="mt-3 rounded-lg bg-chip p-3 text-sm leading-5">
          <p className="font-medium">Explanation</p>
          <p translate="no" className="mt-1 whitespace-pre-line text-muted">{quiz.explanation}</p>
        </div>
      )}
    </div>
  );
}
