import type Hls from "hls.js";

export function finishAtGap({ Events }: typeof Hls, hls: Hls, el: HTMLVideoElement) {
  const finish = () => {
    const last = hls.latestLevelDetails?.fragments.at(-1);
    if (last?.endList && last.gap) hls.trigger(Events.BUFFER_EOS, { type: null });
  };
  hls.on(Events.FRAG_BUFFERED, finish);
  el.addEventListener("waiting", finish);
  hls.on(Events.DESTROYING, () => el.removeEventListener("waiting", finish));
}

// Segments can start a few hundredths of a second late. hls.js steps over that gap while the video plays, but a paused seek just before it never ends.
export function skipGaps({ Events }: typeof Hls, hls: Hls, el: HTMLVideoElement) {
  let timer = 0;
  const skip = () => {
    if (!el.seeking) return;
    for (let i = 0; i < el.buffered.length; i++) {
      const start = el.buffered.start(i);
      if (start > el.currentTime && start - el.currentTime < 0.25) {
        el.currentTime = start;
        return;
      }
    }
  };
  const check = () => {
    clearTimeout(timer);
    timer = window.setTimeout(skip, 250);
  };
  hls.on(Events.FRAG_BUFFERED, check);
  el.addEventListener("seeking", check);
  hls.on(Events.DESTROYING, () => {
    clearTimeout(timer);
    el.removeEventListener("seeking", check);
  });
}
