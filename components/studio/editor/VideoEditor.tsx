"use client";

import { useRouter } from "next/navigation";
import { Fragment, type ReactNode, useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { toast } from "@/components/Toast";
import { openFeedback } from "@/components/shell/FeedbackPanel";
import { videoEditState } from "@/lib/actions/editor";
import { adTimes, MID_ROLL_SECONDS } from "@/lib/adTypes";
import type { EditState, Fix } from "@/lib/editTypes";
import type { EditorData } from "@/lib/editorData";
import { elementName, endScreenStart, MIN_DURATION } from "@/lib/endscreenLayout";
import { useEditor } from "./context";
import Editor from "./Editor";
import Popup, { type Choice } from "./Popup";
import { Band, Lane, Mark } from "./Timeline";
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

function Row({ tool, filled = false, blocked, choices, onOpen }: { tool: ToolName; filled?: boolean; blocked?: string | boolean; choices?: Choice[]; onOpen: () => void }) {
  const { label, icon } = TOOLS[tool];
  const name = `${filled ? "Edit" : "Add"} ${label.toLowerCase()}`;
  const plus = "grid size-10 place-items-center rounded-full enabled:hover:bg-hover";
  return (
    <div title={typeof blocked === "string" ? blocked : undefined} className={`relative flex h-[53px] items-center border-studio-border pl-3 not-last:border-b ${blocked ? "text-muted" : ""}`}>
      {icon}
      <span className="ml-4 flex-1">{label}</span>
      {choices ? (
        <Popup label={name} choices={choices} disabled={Boolean(blocked)} className={plus}>
          <Icon name="add" />
        </Popup>
      ) : (
        <button type="button" aria-label={name} disabled={Boolean(blocked)} onClick={onOpen} className={filled ? "h-9 rounded-full bg-chip px-4 font-medium enabled:hover:bg-chip-hover" : plus}>
          {filled ? "Edit" : <Icon name="add" />}
        </button>
      )}
    </div>
  );
}

function Marks({ at }: { at: number[] }) {
  const { from, scale } = useEditor();
  return at.map((t, i) => (
    <span key={i} className="absolute top-[11px]" style={{ left: (t - from) * scale }}>
      <Mark className="bg-muted" />
    </span>
  ));
}

const FIXES = { trim: "Trim out segment", audio: "Replace song", mute: "Erase song" };

export default function VideoEditor({ data, initial, fix }: { data: EditorData; initial: EditState; fix?: Fix }) {
  const router = useRouter();
  const { video, quizzes, cards, endScreen, ads, targets } = data;
  const { duration } = video;
  const slots = ads?.on ? adTimes(ads) : [];
  const [tool, setTool] = useState<ToolName | null>(fix?.tool ?? null);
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

  const close = () => {
    setTool(null);
    if (fix) router.replace(`/studio/video/${video.id}/editor`);
  };
  const saved = (next?: EditState) => {
    close();
    if (next) setState(next);
    else router.refresh();
  };
  const row = (name: ToolName, filled = false, blocked: string | false = false, choices?: Choice[]) => <Row tool={name} filled={filled} blocked={busy || blocked} choices={choices} onOpen={() => setTool(name)} />;
  const lane = (name: ToolName, children: ReactNode, rows = 1) =>
    rows > 0 && (
      <Lane
        rows={rows}
        icon={TOOLS[name].icon}
        action={
          <button type="button" aria-label={`Edit ${TOOLS[name].label.toLowerCase()}`} disabled={busy} onClick={() => setTool(name)} className="grid size-9 place-items-center rounded-full enabled:hover:bg-hover disabled:text-muted">
            <Icon name="edit" size={20} />
          </button>
        }
      >
        {children}
      </Lane>
    );

  return (
    <Editor
      video={video}
      title={tool && fix ? FIXES[fix.tool] : tool ? TOOLS[tool].title : "Video editor"}
      sound={tool !== "audio" && tool !== "mute"}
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
              {row("blur", false, false, [
                { text: "Face blur", onPick: () => setTool("faces") },
                { text: "Custom blur", onPick: () => setTool("blur") },
              ])}
              {row("audio")}
              {!video.short && (
                <>
                  {row("end", endScreen.length > 0, duration < MIN_DURATION && "Your video must be at least 25 seconds long")}
                  {row("cards", cards.length > 0)}
                  {ads && row("ads", slots.length > 0, ads.on ? duration < MID_ROLL_SECONDS && "Your video must be at least 8 minutes long" : "Turn on ads for this video first")}
                  {row("quizzes", quizzes.length > 0)}
                </>
              )}
            </div>
          </div>
        )
      }
      lanes={
        !tool && (
          <>
            {lane("quizzes", <Marks at={quizzes.map((q) => q.at)} />, Math.min(1, quizzes.length))}
            {lane("ads", <Marks at={slots} />, Math.min(1, slots.length))}
            {lane("cards", <Marks at={cards.map((c) => c.at)} />, Math.min(1, cards.length))}
            {lane(
              "end",
              endScreen.map((e, row) => (
                <Fragment key={e.id}>
                  <Band range={[endScreenStart(duration), duration]} row={row} />
                  <Band range={[e.start, e.end ?? duration]} row={row} className="bg-muted text-cta-text">
                    {elementName(e, targets)}
                  </Band>
                </Fragment>
              )),
              endScreen.length,
            )}
          </>
        )
      }
    >
      {tool && <Tool name={tool} data={data} fix={fix} onClose={close} onSaved={saved} />}
    </Editor>
  );
}
