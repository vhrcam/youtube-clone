"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import type { LivePoll } from "@/components/live/useLiveViewer";
import { MenuPanel, useDismiss } from "@/components/Menu";
import { toast } from "@/components/Toast";
import { SLOW } from "./StreamDialog";

export type ChatMode = { slow: number; subscribersOnly: boolean; membersOnly?: boolean };

const post = async (id: string, action: "poll" | "settings", body: unknown) => {
  const res = await fetch(`/api/live/${id}/${action}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const { error } = (await res.json().catch(() => ({}))) as { error?: string };
  if (error) toast(error);
  return !error;
};

const field = "h-9 w-full rounded border border-studio-border bg-transparent px-2 text-[13px] outline-none focus:border-blue";
const tool = "flex h-9 items-center gap-2 rounded-sm px-3 text-[13px] font-medium hover:bg-hover";

export default function ChatTools({ id, poll, mode, members }: { id: string; poll: LivePoll | null; mode: ChatMode; members: boolean }) {
  const [open, setOpen] = useState<"poll" | "mode" | null>(null);
  const [question, setQuestion] = useState("");
  const [choices, setChoices] = useState(["", "", "", ""]);
  const ref = useDismiss<HTMLDivElement>(open === "mode", () => setOpen(null));
  const running = poll && !poll.ended;
  const ask = async () => {
    if (!(await post(id, "poll", { question, options: choices }))) return;
    setOpen(null);
    setQuestion("");
    setChoices(["", "", "", ""]);
  };
  return (
    <div>
      <div ref={ref} className="relative flex items-center">
        {running ? (
          <button onClick={() => post(id, "poll", { end: true })} className={tool}>
            <Icon name="poll" size={20} />
            End poll
          </button>
        ) : (
          <button onClick={() => setOpen(open === "poll" ? null : "poll")} aria-expanded={open === "poll"} className={tool}>
            <Icon name="poll" size={20} />
            Start a poll
          </button>
        )}
        <button onClick={() => setOpen(open === "mode" ? null : "mode")} aria-expanded={open === "mode"} className={`ml-auto ${tool}`}>
          <Icon name="settings" size={20} />
          Chat settings
        </button>
        {open === "mode" && (
          <MenuPanel className="top-10 right-0 w-64">
            <div className="space-y-3 px-4 py-2 text-[13px]">
              <label className="block">
                Slow mode
                <select value={mode.slow} onChange={(e) => post(id, "settings", { ...mode, slow: Number(e.target.value) })} className="mt-1 block h-9 w-full rounded border border-studio-border bg-studio-card px-2">
                  {SLOW.map(([n, label]) => (
                    <option key={n} value={n}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex cursor-pointer items-center gap-3">
                <input type="checkbox" checked={mode.subscribersOnly} onChange={(e) => post(id, "settings", { ...mode, subscribersOnly: e.target.checked })} className="size-4 accent-blue" />
                Subscribers-only chat
              </label>
              {members && (
                <label className="flex cursor-pointer items-center gap-3">
                  <input type="checkbox" checked={Boolean(mode.membersOnly)} onChange={(e) => post(id, "settings", { ...mode, membersOnly: e.target.checked })} className="size-4 accent-blue" />
                  Members-only chat
                </label>
              )}
            </div>
          </MenuPanel>
        )}
      </div>
      {open === "poll" && !running && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void ask();
          }}
          className="mt-2 space-y-2 rounded-lg border border-studio-border bg-studio-card p-4"
        >
          <input autoFocus value={question} maxLength={140} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask your community" className={field} />
          {choices.map((c, i) => (
            <input key={i} value={c} maxLength={30} onChange={(e) => setChoices(choices.map((x, j) => (j === i ? e.target.value : x)))} placeholder={`Option ${i + 1}${i > 1 ? " (optional)" : ""}`} className={field} />
          ))}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(null)} className="h-8 rounded-sm px-3 text-[13px] font-medium uppercase hover:bg-hover">
              Cancel
            </button>
            <button disabled={!question.trim() || choices.filter((c) => c.trim()).length < 2} className="h-8 rounded-sm bg-blue px-3 text-[13px] font-medium text-white uppercase disabled:bg-chip disabled:text-muted dark:text-[#0f0f0f]">
              Start poll
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
