import { useEffect, useRef } from "react";
import type { AdEvent } from "@/lib/adTypes";

export function adEvent(id: string, event: AdEvent, seconds = 0) {
  navigator.sendBeacon("/api/ads/event", JSON.stringify({ id, event, seconds }));
}

export function useImpression(id: string) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let timer = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        window.clearTimeout(timer);
        if (!entry.isIntersecting) return;
        timer = window.setTimeout(() => {
          adEvent(id, "impression");
          observer.disconnect();
        }, 1000);
      },
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [id]);
  return ref;
}
