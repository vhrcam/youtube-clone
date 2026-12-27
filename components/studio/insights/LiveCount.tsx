"use client";

import { useEffect, useState } from "react";
import { liveSubscribers } from "@/lib/actions/insights";
import StudioDialog from "../StudioDialog";
import { secondary } from "../styles";

const DIGITS = Array.from({ length: 10 }, (_, n) => n);

function Rolling({ value }: { value: number }) {
  const text = value.toLocaleString("en-US");
  return (
    <p role="status" aria-label={text} className="flex justify-center text-[56px] leading-[64px] font-bold tabular-nums">
      {[...text].map((c, i) =>
        c === "," ? (
          <span key={i - text.length}>,</span>
        ) : (
          <span key={i - text.length} className="h-16 overflow-hidden">
            <span className="block transition-transform duration-700" style={{ transform: `translateY(-${Number(c) * 64}px)` }}>
              {DIGITS.map((n) => (
                <span key={n} className="block h-16">
                  {n}
                </span>
              ))}
            </span>
          </span>
        ),
      )}
    </p>
  );
}

export default function LiveCount({ subscribers }: { subscribers: number }) {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(subscribers);

  useEffect(() => {
    if (!open) return;
    const timer = setInterval(async () => setCount(await liveSubscribers()), 3000);
    return () => clearInterval(timer);
  }, [open]);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${secondary} mt-2`}>
        See live count
      </button>
      {open && (
        <StudioDialog title="Live subscriber count" width={520} onClose={() => setOpen(false)}>
          <div className="py-8">
            <Rolling value={count} />
            <p className="mt-2 flex items-center justify-center gap-2 text-sm text-muted">
              <span className="size-2 animate-pulse rounded-full bg-[var(--viz-main)]" />
              Updating live
            </p>
          </div>
        </StudioDialog>
      )}
    </>
  );
}
