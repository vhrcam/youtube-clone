import { type RefObject, useEffect } from "react";
import type HlsType from "hls.js";

export function useLivePreview(ref: RefObject<HTMLVideoElement | null>, id: string, on: boolean) {
  useEffect(() => {
    const el = ref.current;
    if (!on || !el) return;
    const url = `/stream/${id}/live/master.m3u8?preview=1`;
    let player: HlsType | undefined;
    let retry = 0;
    let over = false;
    const load = async () => {
      const { default: Hls } = await import("hls.js");
      if (over) return;
      if (!Hls.isSupported()) {
        el.src = url;
        return;
      }
      player = new Hls({ liveSyncDurationCount: 2, liveMaxLatencyDurationCount: 4, maxBufferLength: 10, capLevelToPlayerSize: true });
      player.on(Hls.Events.ERROR, (_, data) => {
        if (!data.fatal) return;
        player?.destroy();
        retry = window.setTimeout(load, 2000);
      });
      player.loadSource(url);
      player.attachMedia(el);
      void el.play().catch(() => {});
    };
    void load();
    return () => {
      over = true;
      window.clearTimeout(retry);
      player?.destroy();
      el.removeAttribute("src");
      el.load();
    };
  }, [ref, id, on]);
}
