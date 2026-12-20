"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { Icon } from "@/components/icons";
import { useDismiss } from "@/components/Menu";
import { toast } from "@/components/Toast";
import { deleteActivityRange, setYouTubeHistory } from "@/lib/actions/history";
import { GOOGLE } from "@/lib/brand";
import { line, muted, round, textButton } from "./activity";
import GDialog from "./GDialog";

const HOUR = 3_600_000;
const PATH = "/myactivity/product/youtube";

type Dialog = "controls" | "all" | "range" | null;

function Controls({ watch, search, onClose }: { watch: boolean; search: boolean; onClose: () => void }) {
  const router = useRouter();
  const [w, setW] = useState(watch);
  const [s, setS] = useState(search);
  const save = async () => {
    await setYouTubeHistory(w, s);
    onClose();
    router.refresh();
    toast(w || s ? "YouTube History is on" : "YouTube History is paused");
  };
  const box = "size-[18px] shrink-0 accent-[#0b57d0] dark:accent-[#a8c7fa]";
  return (
    <GDialog label="YouTube History" onClose={onClose}>
      <h2 className="text-2xl">YouTube History</h2>
      <p className={`mt-4 text-sm leading-5 ${muted}`}>
        Saves the YouTube videos you watch and the things you search for on YouTube to your {GOOGLE} Account, to give you better recommendations, remember where you left off, and more.
      </p>
      <label className="mt-6 flex items-center gap-4 text-sm">
        <input type="checkbox" checked={w} onChange={(e) => setW(e.target.checked)} className={box} />
        Include the YouTube videos you watch
      </label>
      <label className="mt-4 flex items-center gap-4 text-sm">
        <input type="checkbox" checked={s} onChange={(e) => setS(e.target.checked)} className={box} />
        Include your searches on YouTube
      </label>
      <div className="mt-6 flex justify-end gap-2">
        <button onClick={onClose} className={textButton}>
          Cancel
        </button>
        <button onClick={save} disabled={w === watch && s === search} className={textButton}>
          Save
        </button>
      </div>
    </GDialog>
  );
}

function Range({ onDelete, onClose }: { onDelete: (from: number, to: number) => void; onClose: () => void }) {
  const [after, setAfter] = useState("");
  const [before, setBefore] = useState("");
  const from = after ? new Date(`${after}T00:00`).getTime() : NaN;
  const to = before ? new Date(`${before}T00:00`).getTime() + 86_400_000 : NaN;
  const field = `mt-1 h-12 w-full rounded border bg-transparent px-3 text-base ${line}`;
  return (
    <GDialog label="Delete activity from a custom range" onClose={onClose}>
      <h2 className="text-2xl">Delete activity from a custom range</h2>
      <div className="mt-6 grid grid-cols-2 gap-4">
        <label className={`text-xs ${muted}`}>
          After
          <input type="date" value={after} onChange={(e) => setAfter(e.target.value)} className={field} />
        </label>
        <label className={`text-xs ${muted}`}>
          Before
          <input type="date" value={before} onChange={(e) => setBefore(e.target.value)} className={field} />
        </label>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <button onClick={onClose} className={textButton}>
          Cancel
        </button>
        <button onClick={() => onDelete(from, to)} disabled={!(from < to)} className={textButton}>
          Delete
        </button>
      </div>
    </GDialog>
  );
}

export default function HistoryTools({ watch, search, query }: { watch: boolean; search: boolean; query: string }) {
  const router = useRouter();
  const [text, setText] = useState(query);
  const [menu, setMenu] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const closeMenu = useCallback(() => setMenu(false), []);
  const menuRef = useDismiss<HTMLDivElement>(menu, closeMenu);
  const close = useCallback(() => setDialog(null), []);
  const on = watch || search;
  const find = (q: string) => router.push(q ? `${PATH}?q=${encodeURIComponent(q)}` : PATH);

  const remove = async (from: number, to: number) => {
    setMenu(false);
    setDialog(null);
    await deleteActivityRange(from, to);
    router.refresh();
    toast("Deletion complete");
  };

  return (
    <>
      <button onClick={() => setDialog("controls")} className={`flex w-full items-center gap-4 rounded-xl border p-4 text-left hover:bg-[#444746]/[.04] dark:hover:bg-[#c4c7c5]/[.04] ${line}`}>
        <span className={`grid size-10 shrink-0 place-items-center rounded-full ${on ? "bg-[#c4eed0] text-[#0f5223] dark:bg-[#0f5223] dark:text-[#c4eed0]" : "bg-[#e9eef6] dark:bg-[#333537]"}`}>
          <Icon name={on ? "check" : "pause"} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-medium">{on ? "Saving" : "Paused"}</span>
          <span className={`block text-sm leading-5 ${muted}`}>
            {watch && search
              ? "Including the YouTube videos you watch and your searches on YouTube"
              : watch
                ? "Including the YouTube videos you watch"
                : search
                  ? "Including your searches on YouTube"
                  : "YouTube History isn't being saved"}
          </span>
        </span>
        <Icon name="chevronRight" className={muted} />
      </button>

      <div className="mt-6 mb-4 flex items-center gap-2">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            find(text.trim());
          }}
          className="flex h-12 min-w-0 flex-1 items-center rounded-full bg-[#e9eef6] px-1 focus-within:bg-white focus-within:shadow-[0_1px_3px_rgba(0,0,0,0.3)] dark:bg-[#282a2c] dark:focus-within:bg-[#333537]"
        >
          <button aria-label="Search" className={`${round} size-10`}>
            <Icon name="search" />
          </button>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Search your activity"
            aria-label="Search your activity"
            className="h-full min-w-0 flex-1 bg-transparent px-2 text-base outline-none placeholder:text-[#444746] dark:placeholder:text-[#c4c7c5]"
          />
          {text && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setText("");
                if (query) find("");
              }}
              className={`${round} size-10`}
            >
              <Icon name="close" />
            </button>
          )}
        </form>
        <div ref={menuRef} className="relative">
          <button
            aria-haspopup="menu"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
            className={`flex h-10 items-center gap-2 rounded-full border pr-3 pl-4 text-sm font-medium hover:bg-[#444746]/[.08] dark:hover:bg-[#c4c7c5]/[.08] ${line}`}
          >
            <Icon name="trash" size={18} />
            Delete
            <Icon name="chevronDown" size={18} />
          </button>
          {menu && (
            <div role="menu" className="absolute top-12 right-0 z-20 w-56 rounded-lg bg-white py-2 shadow-[0_2px_6px_2px_rgba(0,0,0,0.15)] dark:bg-[#2d2f31]">
              {(
                [
                  ["Last hour", () => remove(Date.now() - HOUR, Date.now() + 60_000)],
                  ["Last day", () => remove(Date.now() - 24 * HOUR, Date.now() + 60_000)],
                  ["All time", () => setDialog("all")],
                  ["Custom range", () => setDialog("range")],
                ] as const
              ).map(([label, act]) => (
                <button
                  key={label}
                  role="menuitem"
                  onClick={() => {
                    setMenu(false);
                    act();
                  }}
                  className="flex h-12 w-full items-center px-4 text-left text-sm hover:bg-[#444746]/[.08] dark:hover:bg-[#c4c7c5]/[.08]"
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {dialog === "controls" && <Controls watch={watch} search={search} onClose={close} />}
      {dialog === "range" && <Range onDelete={remove} onClose={close} />}
      {dialog === "all" && (
        <GDialog label="Delete all YouTube History?" onClose={close}>
          <h2 className="text-2xl">Delete all YouTube History?</h2>
          <p className={`mt-4 text-sm leading-5 ${muted}`}>All of the YouTube videos you&apos;ve watched and the things you&apos;ve searched for on YouTube will be deleted from your {GOOGLE} Account.</p>
          <div className="mt-6 flex justify-end gap-2">
            <button onClick={close} className={textButton}>
              Cancel
            </button>
            <button onClick={() => remove(0, Number.MAX_SAFE_INTEGER)} className={textButton}>
              Delete
            </button>
          </div>
        </GDialog>
      )}
    </>
  );
}
