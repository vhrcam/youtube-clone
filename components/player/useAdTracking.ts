import { type RefObject, useEffect, useEffectEvent } from "react";
import { adEvent } from "@/components/ads/track";
import type { Ad } from "@/lib/adTypes";

export function useAdTracking(media: RefObject<HTMLVideoElement | null>, ad: Ad | null, onStart?: () => void, onEnd?: () => void) {
  const started = useEffectEvent(() => onStart?.());
  const ended = useEffectEvent(() => onEnd?.());

  useEffect(() => {
    const el = media.current;
    if (!el || !ad) return;
    let shown = false;
    let viewed = false;
    let done = false;
    let last = 0;

    const onPlaying = () => {
      if (shown) return;
      shown = true;
      adEvent(ad.id, "impression");
      started();
    };
    const view = (t: number) => {
      if (viewed) return;
      viewed = true;
      adEvent(ad.id, "view", t);
    };
    const complete = () => {
      if (done) return;
      done = true;
      view(ad.duration);
      adEvent(ad.id, "complete", ad.duration);
    };
    const onEnded = () => {
      complete();
      ended();
    };
    const onTime = () => {
      const t = el.currentTime;
      if (!el.paused && t < last - 1) complete();
      if (t >= ad.viewAfter) view(t);
      last = t;
    };

    el.addEventListener("playing", onPlaying);
    el.addEventListener("timeupdate", onTime);
    el.addEventListener("ended", onEnded);
    return () => {
      el.removeEventListener("playing", onPlaying);
      el.removeEventListener("timeupdate", onTime);
      el.removeEventListener("ended", onEnded);
    };
  }, [media, ad]);
}
