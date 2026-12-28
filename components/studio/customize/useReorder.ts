import { useRef, useState } from "react";
import { flushSync } from "react-dom";

export const moved = <T>(list: T[], from: number, to: number) => {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
};

export function useReorder<T extends HTMLElement>(move: (from: number, to: number) => void) {
  const list = useRef<T>(null);
  const [dragging, setDragging] = useState<number | null>(null);

  const drag = (index: number, y: number) => {
    const rows = list.current!.children;
    const middle = (i: number) => {
      const box = rows[i].getBoundingClientRect();
      return box.top + box.height / 2;
    };
    if (index < rows.length - 1 && y > middle(index + 1)) return index + 1;
    return index > 0 && y < middle(index - 1) ? index - 1 : index;
  };

  const handle = (index: number) => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button) return;
      let at = index;
      setDragging(at);
      const onMove = (e: PointerEvent) => {
        for (let next = drag(at, e.clientY); next !== at; next = drag(at, e.clientY)) {
          flushSync(() => {
            move(at, next);
            setDragging(next);
          });
          at = next;
        }
      };
      const stop = () => {
        setDragging(null);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", stop);
        window.removeEventListener("pointercancel", stop);
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", stop);
      window.addEventListener("pointercancel", stop);
    },
    onKeyDown: (e: React.KeyboardEvent) => {
      const to = index + (e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0);
      if (to === index || to < 0 || to >= list.current!.children.length) return;
      e.preventDefault();
      flushSync(() => move(index, to));
      list.current!.children[to].querySelector<HTMLElement>("[data-handle]")?.focus();
    },
  });

  return { list, dragging, handle };
}
