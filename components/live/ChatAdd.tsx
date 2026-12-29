"use client";

import { type ReactNode, useCallback, useState } from "react";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { SuperChatIcon } from "@/components/watch/icons";
import { liveAction } from "./Banners";

export type Adding = "poll" | "qna" | "goal";

const primary = "h-9 rounded-full bg-[#065fd4] px-4 text-sm font-medium text-white hover:bg-[#0556bf] disabled:opacity-50 dark:bg-[#3ea6ff] dark:text-[#0f0f0f] dark:hover:bg-[#65b8ff]";
const field = "block w-full border-b border-divider bg-transparent py-1.5 text-sm leading-5 outline-none placeholder:text-muted focus:border-current";

export function ChatPanelForm({ title, action, disabled, onClose, onSubmit, children }: { title: string; action: string; disabled: boolean; onClose: () => void; onSubmit: () => Promise<boolean>; children: ReactNode }) {
  const [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (disabled || busy) return;
        setBusy(true);
        if (await onSubmit()) onClose();
        else setBusy(false);
      }}
    >
      <div className="flex h-12 items-center border-b border-divider pr-1 pl-4">
        <span className="flex-1 text-sm font-medium">{title}</span>
        <button type="button" aria-label="Close" className="grid size-10 place-items-center rounded-full hover:bg-chip-hover" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      <div className="px-4 pt-3">{children}</div>
      <div className="flex justify-end px-4 py-3">
        <button disabled={disabled || busy} className={primary}>
          {action}
        </button>
      </div>
    </form>
  );
}

export function AddMenu({ polling, asking, goals, onPick }: { polling: boolean; asking: boolean; goals: boolean; onPick: (what: Adding) => void }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  const pick = (what: Adding) => () => {
    close();
    onPick(what);
  };
  if (polling && asking && !goals) return null;
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-label="Add" title="Add" aria-expanded={open} className={`grid size-10 place-items-center rounded-full hover:bg-chip-hover ${open ? "text-blue" : "text-muted"}`} onClick={() => setOpen(!open)}>
        <Icon name="add" />
      </button>
      {open && (
        <MenuPanel className="bottom-11 left-0 w-max min-w-[200px]">
          {!polling && (
            <MenuItem icon={<Icon name="poll" />} onClick={pick("poll")}>
              Create a poll
            </MenuItem>
          )}
          {!asking && (
            <MenuItem icon={<Icon name="help" />} onClick={pick("qna")}>
              Start a Q&amp;A
            </MenuItem>
          )}
          {goals && (
            <MenuItem icon={<SuperChatIcon className="size-6" />} onClick={pick("goal")}>
              Set a Super Chat goal
            </MenuItem>
          )}
        </MenuPanel>
      )}
    </div>
  );
}

export function PollForm({ videoId, onClose }: { videoId: string; onClose: () => void }) {
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const set = (i: number, value: string) => setOptions(options.map((o, j) => (j === i ? value : o)));
  return (
    <ChatPanelForm
      title="Create a poll"
      action="Ask your community"
      disabled={!question.trim() || options.filter((o) => o.trim()).length < 2}
      onClose={onClose}
      onSubmit={() => liveAction(videoId, "poll", { question, options })}
    >
      <input autoFocus aria-label="Question" value={question} maxLength={100} placeholder="Ask a question" className={field} onChange={(e) => setQuestion(e.target.value)} />
      <div className="mt-2 space-y-1">
        {options.map((o, i) => (
          <div key={i} className="flex items-center gap-1">
            <input aria-label={`Option ${i + 1}`} value={o} maxLength={30} placeholder={`Option ${i + 1}`} className={field} onChange={(e) => set(i, e.target.value)} />
            {options.length > 2 && (
              <button type="button" aria-label={`Remove option ${i + 1}`} className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-chip-hover" onClick={() => setOptions(options.filter((_, j) => j !== i))}>
                <Icon name="close" size={20} />
              </button>
            )}
          </div>
        ))}
      </div>
      {options.length < 4 && (
        <button type="button" className="mt-2 -ml-3 h-8 rounded-full px-3 text-xs font-medium text-blue hover:bg-blue-hover" onClick={() => setOptions([...options, ""])}>
          Add option
        </button>
      )}
    </ChatPanelForm>
  );
}

export function QnaForm({ videoId, onClose }: { videoId: string; onClose: () => void }) {
  const [prompt, setPrompt] = useState("");
  return (
    <ChatPanelForm title="Live Q&A" action="Start Q&A" disabled={!prompt.trim()} onClose={onClose} onSubmit={() => liveAction(videoId, "qna", { op: "start", prompt })}>
      <input autoFocus aria-label="Prompt" value={prompt} maxLength={200} placeholder="Add a prompt" className={field} onChange={(e) => setPrompt(e.target.value)} />
      <p className="mt-1 text-right text-xs text-muted tabular-nums">{prompt.length}/200</p>
      <p className="text-xs leading-[18px] text-muted">Your prompt is pinned to the top of chat. Questions from viewers come to a list that only you can see.</p>
    </ChatPanelForm>
  );
}

export function GoalForm({ videoId, onClose }: { videoId: string; onClose: () => void }) {
  const [amount, setAmount] = useState("");
  const [text, setText] = useState("");
  return (
    <ChatPanelForm
      title="Super Chat goal"
      action="Start goal"
      disabled={!Number(amount) || !text.trim()}
      onClose={onClose}
      onSubmit={() => liveAction(videoId, "goal", { amount: Math.round(Number(amount) * 100), text })}
    >
      <div className="flex items-baseline gap-1">
        <span className="text-sm text-muted">$</span>
        <input autoFocus aria-label="Goal amount" inputMode="decimal" value={amount} placeholder="100" className={field} onChange={(e) => /^\d{0,6}(\.\d{0,2})?$/.test(e.target.value) && setAmount(e.target.value)} />
      </div>
      <input aria-label="When you reach it" value={text} maxLength={100} placeholder="What will you do when you reach it?" className={`${field} mt-2`} onChange={(e) => setText(e.target.value)} />
      <p className="mt-1 text-right text-xs text-muted tabular-nums">{text.length}/100</p>
      <p className="text-xs leading-[18px] text-muted">Everyone in chat sees your progress. Super Chats and Super Stickers sent from now on count.</p>
    </ChatPanelForm>
  );
}

export function AskForm({ prompt, handle, onAsk, onClose }: { prompt: string; handle: string; onAsk: (text: string) => Promise<boolean>; onClose: () => void }) {
  const [text, setText] = useState("");
  return (
    <ChatPanelForm title="Ask a question" action="Submit" disabled={!text.trim()} onClose={onClose} onSubmit={() => onAsk(text.trim())}>
      <p className="mb-2 text-[13px] leading-4 text-muted">{prompt}</p>
      <input autoFocus aria-label="Your question" value={text} maxLength={200} placeholder="Ask a question" className={field} onChange={(e) => setText(e.target.value)} />
      <p className="mt-1 text-right text-xs text-muted tabular-nums">{text.length}/200</p>
      <p className="text-xs leading-[18px] text-muted">Only @{handle} sees your question unless they choose to answer it.</p>
    </ChatPanelForm>
  );
}
