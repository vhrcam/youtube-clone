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
