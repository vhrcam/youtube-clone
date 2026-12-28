"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { toast } from "@/components/Toast";
import { openFeedback } from "@/components/shell/FeedbackPanel";
import { videoEditState } from "@/lib/actions/editor";
import type { EditState } from "@/lib/editTypes";
import type { EditorData } from "@/lib/editorData";
import { useEditor } from "./context";
import Editor from "./Editor";
import { Lane, Mark } from "./Timeline";
import { Tool, type ToolName, TOOLS } from "./tools";

function More({ videoId }: { videoId: string }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-label="More options" aria-expanded={open} onClick={() => setOpen(!open)} className="grid size-10 place-items-center rounded-full hover:bg-hover">
        <Icon name="more" />
      </button>
      {open && (
        <MenuPanel className="top-full right-0 w-56">
          <MenuItem href={`/api/studio/download?v=${videoId}`} onClick={close}>
            Download video
          </MenuItem>
          <MenuItem
            onClick={() => {
              close();
              openFeedback();
            }}
          >
            Send feedback
          </MenuItem>
        </MenuPanel>
      )}
    </div>
  );
}

function Row({ tool, filled = false, blocked, children, onOpen }: { tool: ToolName; filled?: boolean; blocked?: string | boolean; children?: ReactNode; onOpen: () => void }) {
  const { label, icon } = TOOLS[tool];
  return (
    <div title={typeof blocked === "string" ? blocked : undefined} className={`relative flex h-[53px] items-center border-studio-border pl-3 not-last:border-b ${blocked ? "text-muted" : ""}`}>
      {icon}
      <span className="ml-4 flex-1">{label}</span>
      <button
        type="button"
        aria-label={`${filled ? "Edit" : "Add"} ${label.toLowerCase()}`}
        disabled={Boolean(blocked)}
        onClick={onOpen}
        className={filled ? "h-9 rounded-full bg-chip px-4 font-medium enabled:hover:bg-chip-hover" : "grid size-10 place-items-center rounded-full enabled:hover:bg-hover"}
      >
        {filled ? "Edit" : <Icon name="add" />}
      </button>
      {children}
    </div>
  );
}

function Marks({ at }: { at: number[] }) {
  const { from, scale } = useEditor();
  return at.map((t, i) => (
    <span key={i} className="absolute top-[11px]" style={{ left: (t - from) * scale }}>
      <Mark className="bg-text/50" />
    </span>
  ));
}

export default function VideoEditor({ data, initial }: { data: EditorData; initial: EditState }) {
  const router = useRouter();
  const { video, quizzes } = data;
  const [tool, setTool] = useState<ToolName | null>(null);
  const [state, setState] = useState(initial);
  const busy = state.status === "processing";

  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(async () => {
      const next = await videoEditState(video.id).catch(() => null);
      if (!next) return;
      setState(next);
      if (next.status !== "idle") return;
      toast("Your changes are live");
      router.refresh();
    }, 2000);
    return () => clearInterval(timer);
  }, [busy, video.id, router]);

  const saved = (next?: EditState) => {
    setTool(null);
    if (next) setState(next);
    else router.refresh();
  };
  const row = (name: ToolName, filled = false, blocked?: string | false) => <Row tool={name} filled={filled} blocked={busy || blocked} onOpen={() => setTool(name)} />;
  const lane = (name: ToolName, at: number[]) =>
    at.length > 0 && (
      <Lane
        icon={TOOLS[name].icon}
        action={
          <button type="button" aria-label={`Edit ${TOOLS[name].label.toLowerCase()}`} disabled={busy} onClick={() => setTool(name)} className="grid size-9 place-items-center rounded-full enabled:hover:bg-hover disabled:text-muted">
            <Icon name="edit" size={20} />
          </button>
        }
      >
        <Marks at={at} />
      </Lane>
    );

  return (
    <Editor
      video={video}
      title={tool ? TOOLS[tool].title : "Video editor"}
      menu={<More videoId={video.id} />}
      panel={
        !tool && (
          <div className="min-h-0 overflow-y-auto">
            <h2 className="flex h-[38px] items-center pl-9 text-base font-medium">Edit</h2>
            {state.status !== "idle" && (
              <div role="status" className="mx-6 mb-2 rounded-lg bg-chip px-4 py-3">
                {busy ? `Your changes are processing (${state.progress}%). Viewers see the current version until it's done.` : "Your last changes couldn't be processed. Try again."}
                {busy && (
                  <span className="mt-2 block h-1 overflow-hidden rounded-full bg-chip">
                    <span className="block h-full bg-text transition-[width]" style={{ width: `${state.progress}%` }} />
                  </span>
                )}
              </div>
            )}
            <div className="px-6">
              {row("trim")}
              {!video.short && row("quizzes", quizzes.length > 0)}
            </div>
          </div>
        )
      }
      lanes={!tool && lane("quizzes", quizzes.map((q) => q.at))}
    >
      {tool && <Tool name={tool} data={data} onClose={() => setTool(null)} onSaved={saved} />}
    </Editor>
  );
}
