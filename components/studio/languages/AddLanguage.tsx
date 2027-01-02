"use client";

import { useId, useRef } from "react";
import { LANGUAGES } from "@/lib/languages";
import { primary } from "../styles";

export default function AddLanguage({ taken, onAdd }: { taken: string[]; onAdd: (lang: string) => void }) {
  const id = `add${useId().replace(/\W/g, "")}`;
  const list = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const onKey = (e: React.KeyboardEvent) => {
    const items = [...list.current!.children] as HTMLElement[];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const letter = e.key.length === 1 && !e.metaKey && !e.ctrlKey && (e.key !== " " || e.timeStamp - typed.current.at < 800);
    if (letter) typed.current = { text: (e.timeStamp - typed.current.at < 800 ? typed.current.text : "") + e.key.toLowerCase(), at: e.timeStamp };
    const next = letter ? items.find((el) => el.textContent!.toLowerCase().startsWith(typed.current.text)) : e.key === "ArrowDown" ? items[at + 1] : e.key === "ArrowUp" ? items[at - 1] : null;
    if (!next) return;
    e.preventDefault();
    next.focus();
  };
  return (
    <>
      <button type="button" popoverTarget={id} aria-haspopup="listbox" style={{ anchorName: `--${id}` }} className={primary}>
        Add language
      </button>
      <div
        ref={list}
        id={id}
        popover="auto"
        role="listbox"
        aria-label="Add language"
        onKeyDown={onKey}
        onToggle={(e) => e.newState === "open" && (e.currentTarget.firstElementChild as HTMLElement).focus()}
        style={{ positionAnchor: `--${id}`, positionArea: "bottom span-right", positionTryFallbacks: "flip-inline, flip-block, flip-block flip-inline" }}
        className="m-0 my-1 max-h-[min(400px,50vh)] w-[280px] overflow-y-auto rounded-lg bg-menu py-2 text-text shadow-[0_4px_32px_0_rgba(0,0,0,0.2)]"
      >
        {LANGUAGES.filter(([code]) => !taken.includes(code)).map(([code, name]) => (
          <button
            key={code}
            type="button"
            role="option"
            aria-selected={false}
            onClick={() => {
              list.current!.hidePopover();
              onAdd(code);
            }}
            className="flex min-h-10 w-full items-center px-4 py-2 text-left text-sm outline-none hover:bg-hover focus-visible:bg-hover"
          >
            {name}
          </button>
        ))}
      </div>
    </>
  );
}
