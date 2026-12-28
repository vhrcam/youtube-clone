"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { secondary } from "../styles";
import { RedoIcon, UndoIcon } from "./icons";

type Steps = { undo: boolean; redo: boolean; step: (by: number) => void };

export function useHistory<T>(initial: T) {
  const [{ list, at }, set] = useState<{ list: T[]; at: number; tag: string | null }>({ list: [initial], at: 0, tag: null });
  const change = (next: (value: T) => T, tag: string | null = null) =>
    set((s) => {
      const value = next(s.list[s.at]);
      if (tag && tag === s.tag) return { ...s, list: [...s.list.slice(0, s.at), value] };
      return { list: [...s.list.slice(0, s.at + 1), value], at: s.at + 1, tag };
    });
  const step = (by: number) => set((s) => ({ ...s, at: Math.min(s.list.length - 1, Math.max(0, s.at + by)), tag: null }));
  return { value: list[at], change, steps: { undo: at > 0, redo: at < list.length - 1, step } };
}

export function UndoRedo({ steps }: { steps?: Steps }) {
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "z" || (e.target as HTMLElement).closest("input, textarea")) return;
    e.preventDefault();
    steps?.step(e.shiftKey ? 1 : -1);
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);
  return (
    <>
      <button type="button" disabled={!steps?.undo} onClick={() => steps?.step(-1)} className={secondary}>
        <UndoIcon size={22} />
        <span className="max-[760px]:sr-only">Undo</span>
      </button>
      <button type="button" disabled={!steps?.redo} onClick={() => steps?.step(1)} className={secondary}>
        <RedoIcon size={22} />
        <span className="max-[760px]:sr-only">Redo</span>
      </button>
    </>
  );
}
