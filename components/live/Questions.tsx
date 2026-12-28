"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { DeleteIcon, MoreVertIcon } from "@/components/watch/icons";
import type { LiveQna, LiveQuestion } from "@/lib/qna";
import { liveAction } from "./Banners";
import { useLiveEvents } from "./useLiveEvents";

function Actions({ onSelect, onDelete, onHide }: { onSelect: () => void; onDelete: () => void; onHide: () => void }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  const pick = (run: () => void) => () => {
    close();
    run();
  };
  return (
    <div ref={ref} className={`absolute top-1 right-2 ${open ? "" : "opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100"}`}>
      <button aria-label="Question actions" className="grid size-8 place-items-center rounded-full bg-bg hover:bg-chip-hover" onClick={() => setOpen(!open)}>
        <MoreVertIcon className="size-5" />
      </button>
      {open && (
        <MenuPanel className="top-8 right-0 w-max min-w-[220px]">
          <MenuItem icon={<Icon name="check" />} onClick={pick(onSelect)}>
            Select question
          </MenuItem>
          <MenuItem icon={<DeleteIcon className="size-6" />} onClick={pick(onDelete)}>
            Delete
          </MenuItem>
          <MenuItem icon={<Icon name="personRemove" />} onClick={pick(onHide)}>
            Hide user on this channel
          </MenuItem>
        </MenuPanel>
      )}
    </div>
  );
}

export default function Questions({ videoId, qna }: { videoId: string; qna: LiveQna }) {
  const [questions, setQuestions] = useState<LiveQuestion[] | null>(null);
  const list = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/live/${videoId}/qna`).catch(() => null);
    if (res?.ok) setQuestions(((await res.json()) as { questions: LiveQuestion[] }).questions);
  }, [videoId]);

  useLiveEvents([`broadcast:${videoId}`], (event, data) => {
    if (event === "connected" || event === "reconnected") void load();
    else if (event === "question") setQuestions((q) => [...(q ?? []).filter((x) => x.id !== (data as LiveQuestion).id), data as LiveQuestion].slice(-200));
    else if (event === "questionsRemoved") setQuestions((q) => q && q.filter((x) => !(data as { ids: string[] }).ids.includes(x.id)));
  });

  const selected = qna.question?.id;
  const [before, setBefore] = useState(selected);
  if (before !== selected) {
    setBefore(selected);
    if (before) setQuestions((q) => q && q.map((x) => (x.id === before ? { ...x, answered: true } : x)));
  }

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [questions?.length]);

  return (
    <div ref={list} className="h-full overflow-y-auto py-2">
      {questions?.map((q) => (
        <div key={q.id} className={`group/row relative flex items-start py-2 pr-12 pl-6 text-[13px] leading-4 ${q.id === selected ? "bg-hover" : ""}`}>
          <Actions
            onSelect={() => void liveAction(videoId, "qna", { op: "select", questionId: q.id })}
            onDelete={() => void liveAction(videoId, "qna", { op: "delete", questionId: q.id })}
            onHide={() => void liveAction(videoId, "moderate", { op: "hide", channelId: q.author.id })}
          />
          <Avatar src={q.author.avatar} name={q.author.name} size={24} className="shrink-0" />
          <div className={`ml-4 min-w-0 py-1 break-words ${q.answered && q.id !== selected ? "text-muted" : ""}`}>
            <span translate="no" className="mr-2 font-medium text-muted">@{q.author.handle}</span>
            <span translate="no">{q.text}</span>
            {q.id === selected ? <span className="mt-1 block text-xs font-medium text-blue">Answering now</span> : q.answered && <span className="mt-1 block text-xs">Answered</span>}
          </div>
        </div>
      ))}
      {questions?.length === 0 && (
        <div className="flex h-full flex-col items-center justify-center px-10 text-center">
          <Icon name="help" size={40} className="text-muted" />
          <p className="mt-3 text-sm font-medium">No questions yet</p>
          <p className="mt-1 text-[13px] leading-[18px] text-muted">Questions from your viewers show up here. Select one to pin it to the top of chat.</p>
        </div>
      )}
    </div>
  );
}
