"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type Props = { title: string; text: string; anchor?: HTMLElement | null; onClose: () => void; onSignIn?: () => void };

export default function SignInCard({ title, text, anchor = null, onClose, onSignIn }: Props) {
  const layer = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [spot, setSpot] = useState<{ left: number; top: number } | null>(null);
  const close = useEffectEvent(onClose);

  useLayoutEffect(() => {
    const place = () => {
      if (!anchor || window.innerWidth <= 656) return setSpot(null);
      const at = anchor.getBoundingClientRect();
      const { width, height } = card.current!.getBoundingClientRect();
      const { clientWidth, clientHeight } = document.documentElement;
      const under = [at.left, at.right - width];
      const beside = [at.right, at.left - width];
      const spots = [
        ...under.map((left) => ({ left, top: at.bottom })),
        ...beside.map((left) => ({ left, top: at.top })),
        ...under.map((left) => ({ left, top: at.top - height })),
        ...beside.map((left) => ({ left, top: at.bottom - height })),
      ];
      const fits = spots.find(({ left, top }) => left >= 0 && top >= 0 && left + width <= clientWidth && top + height <= clientHeight);
      setSpot(fits ?? { left: Math.max(0, Math.min(at.left, clientWidth - width)), top: Math.max(0, Math.min(at.bottom, clientHeight - height)) });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [anchor]);

  useEffect(() => {
    card.current!.focus({ preventScroll: true });
    const onDown = (e: PointerEvent) => {
      if (!layer.current!.contains(e.target as Node) && !anchor?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      close();
    };
    const hold = (e: Event) => e.preventDefault();
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("wheel", hold, { passive: false });
    document.addEventListener("touchmove", hold, { passive: false });
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("wheel", hold);
      document.removeEventListener("touchmove", hold);
    };
  }, [anchor]);

  const full = document.fullscreenElement;
  return createPortal(
    <div
      ref={layer}
      className={spot ? "" : "fixed inset-0 z-[2400] flex items-center justify-center bg-scrim p-4"}
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={card}
        role="dialog"
        aria-label={title}
        tabIndex={-1}
        style={spot ?? undefined}
        className={`w-max max-w-full rounded-3xl bg-menu p-6 text-center font-sans text-text shadow-[0_16px_24px_2px_rgba(0,0,0,0.14),0_6px_30px_5px_rgba(0,0,0,0.12),0_8px_10px_-5px_rgba(0,0,0,0.4)] outline-none dark:bg-[#212121] ${spot ? "fixed z-[2400]" : ""}`}
      >
        <p className="text-xl leading-7 font-semibold">{title}</p>
        <p className="mt-2 text-sm leading-5 text-muted">{text}</p>
        <a
          href={`/signin?next=${encodeURIComponent(location.pathname + location.search)}`}
          className="mt-4 flex h-10 items-center justify-center rounded-full bg-cta px-4 text-sm font-medium text-cta-text hover:opacity-90"
          onClick={() => {
            onSignIn?.();
            onClose();
          }}
        >
          Sign in
        </a>
      </div>
    </div>,
    full && full !== document.documentElement ? full : document.body,
  );
}
