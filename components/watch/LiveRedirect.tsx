"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useLiveEvents } from "@/components/live/useLiveEvents";
import type { RedirectTarget } from "@/lib/redirects";

const SECONDS = 10;

export default function LiveRedirect({ videoId, live }: { videoId: string; live: boolean }) {
  const router = useRouter();
  const [target, setTarget] = useState<RedirectTarget | null>(null);
  const [left, setLeft] = useState(SECONDS);

  useLiveEvents([`live:${videoId}`], (event, data) => event === "ended" && setTarget((data as { redirect?: RedirectTarget | null }).redirect ?? null), live);

  const href = target && `/watch?v=${target.id}`;
  useEffect(() => {
    if (!href) return;
    const timer = setTimeout(() => (left > 1 ? setLeft(left - 1) : router.push(href)), 1000);
    return () => clearTimeout(timer);
  }, [href, left, router]);

  if (!target || !href) return null;
  return (
    <div role="status" className="fixed bottom-6 left-6 z-[2200] w-[380px] max-w-[calc(100vw-48px)] rounded-xl bg-menu p-4 shadow-[0_4px_32px_rgba(0,0,0,0.3)]">
      <p className="text-sm text-muted">This stream ended. Taking you to another one in {left}</p>
      <div className="mt-3 flex gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={target.thumbnail} alt="" className="aspect-video w-32 shrink-0 rounded-lg object-cover" />
        <div className="min-w-0">
          <p translate="no" className="line-clamp-2 text-sm leading-5 font-medium">{target.title}</p>
          <p translate="no" className="mt-1 truncate text-xs text-muted">{target.channel}</p>
        </div>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <button onClick={() => setTarget(null)} className="h-9 rounded-full px-4 text-sm font-medium hover:bg-hover">
          Cancel
        </button>
        <button onClick={() => router.push(href)} className="h-9 rounded-full bg-cta px-4 text-sm font-medium text-cta-text">
          Go now
        </button>
      </div>
    </div>
  );
}
