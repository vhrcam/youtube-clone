import { flushSync } from "react-dom";

let latest = 0;

function name(el: Element, value: string, group = "") {
  const { style } = el as HTMLElement;
  style.viewTransitionName = value;
  style.viewTransitionClass = group;
}

const topOf = (el?: Element) => el?.getBoundingClientRect().top ?? 0;

export async function glide(list: HTMLElement | null, from: number, to: number, update: () => void) {
  if (!list || from === to) return flushSync(update);
  const all = [...list.children];
  const anchor = scrollY > 0 ? all.find((row, i) => i !== from && row.getBoundingClientRect().bottom > 56) : undefined;
  const move = () => {
    const before = topOf(anchor);
    flushSync(update);
    scrollBy({ top: topOf(anchor) - before, behavior: "instant" });
  };
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return move();
  const id = ++latest;
  const moving = all.filter((row, i) => {
    const { top, bottom } = row.getBoundingClientRect();
    return i === from || (i >= Math.min(from, to) && i <= Math.max(from, to) && bottom > -200 && top < innerHeight + 200);
  });
  const above = [document.getElementById("masthead"), document.getElementById("miniplayer")].filter((el) => el !== null);
  for (const row of all) name(row, "");
  moving.forEach((row, i) => name(row, `item-${i}`, "playlist-vote"));
  for (const el of above) name(el, el.id);
  const transition = document.startViewTransition(move);
  transition.ready.catch(() => {});
  await transition.finished;
  if (id === latest) for (const el of [...moving, ...above]) name(el, "");
}
