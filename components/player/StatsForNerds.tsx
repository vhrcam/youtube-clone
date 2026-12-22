"use client";

import type HlsType from "hls.js";
import { type RefObject, useEffect, useRef, useState } from "react";
import type { Latency } from "@/lib/streamTypes";

const ITAG: Record<number, number> = { 1080: 137, 720: 136, 480: 135, 360: 134, 240: 133, 144: 160 };
const QUALITY: Record<number, string> = { 1080: "hd1080", 720: "hd720", 480: "large", 360: "medium", 240: "small", 144: "tiny" };
const SAMPLES = 150;
const LIVE_MODE: Record<Latency, string> = { normal: "Optimized for Normal Latency", low: "Optimized for Low Latency", ultra: "Optimized for Ultra Low Latency" };

export const itagFor = (height: number) => ITAG[height] ?? 137;

export function newCpn() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => chars[b & 63]).join("");
}

const ranges = (r: TimeRanges) => Array.from({ length: r.length }, (_, i) => `${r.start(i).toFixed(3)}-${r.end(i).toFixed(3)}`).join(",");

function ahead(el: HTMLVideoElement) {
  const b = el.buffered;
  for (let i = 0; i < b.length; i++) if (b.start(i) <= el.currentTime + 0.1 && el.currentTime <= b.end(i)) return { start: b.start(i), end: b.end(i) };
  return { start: el.currentTime, end: el.currentTime };
}

function level(hls: HlsType | null) {
  if (!hls) return null;
  const l = hls.levels[hls.currentLevel] ?? hls.levels[hls.loadLevel];
  return l ? { width: l.width, height: l.height, codec: l.videoCodec ?? "avc1", audio: l.audioCodec ?? "mp4a.40.2" } : null;
}

function optimal(hls: HlsType | null, height: number) {
  const levels = [...(hls?.levels ?? [])].sort((a, b) => a.height - b.height);
  return levels.find((l) => l.height >= height) ?? levels.at(-1) ?? null;
}

export function debugInfo(o: { el: HTMLVideoElement; hls: HlsType | null; videoId: string; cpn: string; born: number; lastActive: number; fullscreen: boolean }) {
  const { el, hls } = o;
  const l = level(hls);
  const q = el.getVideoPlaybackQuality();
  const opt = optimal(hls, el.clientHeight * devicePixelRatio);
  const brand = /Edg\//.test(navigator.userAgent) ? "Edge" : /Chrome\//.test(navigator.userAgent) ? "Chrome" : /Firefox\//.test(navigator.userAgent) ? "Firefox" : "Safari";
  return JSON.stringify(
    {
      ns: "yt",
      el: "detailpage",
      cpn: o.cpn,
      ver: 2,
      cmt: el.currentTime.toFixed(3),
      fmt: String(itagFor(l?.height ?? 0)),
      fs: o.fullscreen ? "1" : "0",
      rt: ((performance.now() - o.born) / 1000).toFixed(3),
      euri: "",
      lact: Math.round(performance.now() - o.lastActive),
      state: el.ended ? "5" : el.paused ? "4" : "8",
      volume: Math.round(el.volume * 100),
      cbr: brand,
      cbrver: navigator.userAgent.match(/(?:Chrome|Firefox|Version)\/([\d.]+)/)?.[1] ?? "",
      c: "WEB",
      cplayer: "UNIPLAYER",
      cos: /Mac/.test(navigator.userAgent) ? "Macintosh" : /Windows/.test(navigator.userAgent) ? "Windows" : "X11",
      cplatform: "DESKTOP",
      hl: navigator.language.replace("-", "_"),
      len: (el.duration || 0).toFixed(3),
      afmt: "140",
      muted: el.muted ? "1" : "0",
      docid: o.videoId,
      vct: el.currentTime.toFixed(3),
      vd: (el.duration || 0).toFixed(3),
      vpl: ranges(el.played),
      vbu: ranges(el.buffered),
      vbs: ranges(el.seekable),
      vpa: el.paused ? "1" : "0",
      vsk: el.seeking ? "1" : "0",
      ven: el.ended ? "1" : "0",
      vpr: String(el.playbackRate),
      vrs: String(el.readyState),
      vns: String(el.networkState),
      vec: el.error ? String(el.error.code) : "null",
      vemsg: el.error?.message ?? "",
      vvol: String(el.volume),
      vdom: el.isConnected ? "1" : "0",
      vsrc: el.currentSrc ? "1" : "0",
      vw: String(el.clientWidth),
      vh: String(el.clientHeight),
      dvf: q.droppedVideoFrames,
      tvf: q.totalVideoFrames,
      lct: el.currentTime.toFixed(3),
      lbw: (hls?.bandwidthEstimate ?? 0).toFixed(3),
      optimal_format: opt ? `${opt.height}p` : "",
      user_qual: hls?.autoLevelEnabled === false ? `${l?.height ?? 0}p` : 0,
      debug_videoId: o.videoId,
      debug_playbackQuality: QUALITY[l?.height ?? 0] ?? "auto",
      debug_date: new Date().toString(),
      origin: location.origin,
      timestamp: Date.now(),
    },
    null,
    2,
  );
}

const RATES = [0, 18750, 37500, 81250, 128e3, 256e3, 512e3, 2048e3, 8192e3, 32768e3, 131072e3];
const RAINBOW = ["#000", "#d53e4f", "#f46d43", "#fdae61", "#fee08b", "#e6f598", "#abdda4", "#66c2a5", "#3288bd", "#124588", "#fff"];
const BANDS = {
  speed: { steps: RATES, colors: RAINBOW },
  network: { steps: RATES.map((n) => n / 4), colors: RAINBOW },
  buffer: { steps: [0, 15, 30, 60, 90, 120], colors: ["#000", "#fdae61", "#e6f598", "#66c2a5", "#3288bd", "#fff"] },
  latency: { steps: [0, 3, 10, 15, 30, 60, 90], colors: ["#000", "#66c2a5", "#abdda4", "#e6f598", "#fdae61", "#f46d43", "#a8330f"] },
};

function Chart({ bands, value, tick }: { bands: keyof typeof BANDS; value: number; tick: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    const { steps, colors } = BANDS[bands];
    let k = 0;
    while (k + 2 < steps.length && steps[k + 1] < value) k++;
    const part = Math.min(1, (value - steps[k]) / (steps[k + 1] - steps[k]));
    const x = (tick % SAMPLES) * 2;
    ctx.fillStyle = colors[k];
    ctx.fillRect(x, 0, 2, 22);
    ctx.fillStyle = colors[k + 1];
    ctx.fillRect(x, 22 * (1 - part), 2, 22);
    ctx.clearRect(((tick + 1) % SAMPLES) * 2, 0, 2, 22);
  }, [bands, value, tick]);
  return <canvas ref={ref} width={SAMPLES * 2} height={22} className="m-0.5 inline-block h-[11px] w-[300px] align-bottom" />;
}

type Stats = {
  viewport: string;
  res: string;
  volume: string;
  codecs: string;
  tick: number;
  speed: number;
  network: number;
  buffer: number;
  latency: number;
  sequence: number;
  mystery: string;
  date: string;
};

type Props = { media: RefObject<HTMLVideoElement | null>; hls: RefObject<HlsType | null>; videoId: string; stable: boolean; live: { dvr: boolean; latency: Latency } | null; onClose: () => void };

const SCPN = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

export default function StatsForNerds({ media, hls, videoId, stable, live, onClose }: Props) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [scpn] = useState(() => Array.from(crypto.getRandomValues(new Uint8Array(20)), (b) => SCPN[b % 36]).join("").replace(/(.{4})(?=.)/g, "$1 "));

  useEffect(() => {
    let bytes = 0;
    const h = hls.current;
    const onFrag = (_: unknown, data: { payload?: ArrayBuffer }) => (bytes += data.payload?.byteLength ?? 0);
    h?.on("hlsFragLoaded" as never, onFrag as never);
    let ticks = 0;
    let frames = { total: 0, time: 0, fps: 30 };
    const tick = () => {
      const el = media.current;
      if (!el) return;
      const q = el.getVideoPlaybackQuality();
      if (!el.paused && el.currentTime > frames.time && q.totalVideoFrames > frames.total) {
        const fps = (q.totalVideoFrames - frames.total) / (el.currentTime - frames.time);
        if (frames.total && fps > 5 && fps < 130) frames.fps = [24, 25, 30, 48, 50, 60].reduce((a, b) => (Math.abs(b - fps) < Math.abs(a - fps) ? b : a));
      }
      frames = { total: q.totalVideoFrames, time: el.currentTime, fps: frames.fps };
      const l = level(hls.current);
      const opt = optimal(hls.current, el.clientHeight * devicePixelRatio);
      const dpr = devicePixelRatio === 1 ? "" : `*${devicePixelRatio.toFixed(2)}`;
      const buf = ahead(el);
      const vol = el.muted ? 0 : Math.round(el.volume * 100);
      setStats({
        viewport: `${el.clientWidth}x${el.clientHeight}${dpr} / ${q.droppedVideoFrames} dropped of ${q.totalVideoFrames}`,
        res: `${el.videoWidth}x${el.videoHeight}@${frames.fps} / ${opt ? `${opt.width}x${opt.height}@${frames.fps}` : `${el.videoWidth}x${el.videoHeight}@${frames.fps}`}`,
        volume: `${vol}%/${vol}%${stable ? " DRC" : ""}`,
        codecs: l ? `${l.codec} (${itagFor(l.height)}) / ${l.audio} (140)` : "",
        tick: ticks++,
        speed: hls.current?.bandwidthEstimate ?? 0,
        network: bytes,
        buffer: buf.end - el.currentTime,
        latency: hls.current?.latency ?? 0,
        sequence: Number(hls.current?.latestLevelDetails?.fragments.findLast((f) => f.start <= el.currentTime)?.sn ?? 0),
        mystery: `hls.js, s:${el.ended ? 5 : el.paused ? 4 : 8} t:${el.currentTime.toFixed(2)} b:${buf.start.toFixed(3)}-${buf.end.toFixed(3)}${el.paused ? " P" : ""}${el.loop ? " L" : ""}`,
        date: new Date().toString(),
      });
      bytes = 0;
    };
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 500);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      h?.off("hlsFragLoaded" as never, onFrag as never);
    };
  }, [media, hls, stable]);

  if (!stats) return null;
  const rows: [string, React.ReactNode][] = [
    ["Video ID / sCPN", <span key="id" className="font-mono text-xs leading-4">{`${videoId} / ${scpn}`}</span>],
    ["Viewport / Frames", stats.viewport],
    ["Current / Optimal Res", stats.res],
    ["Volume / Normalized", stats.volume],
    ["Codecs", stats.codecs],
    ["Color", "bt709 / bt709"],
    ["Connection Speed", <><Chart bands="speed" value={stats.speed / 8} tick={stats.tick} /> {Math.round(stats.speed / 1000)} Kbps</>],
    ["Network Activity", <><Chart bands="network" value={stats.network} tick={stats.tick} /> {Math.round(stats.network / 1024)} KB</>],
    ["Buffer Health", <><Chart bands="buffer" value={stats.buffer} tick={stats.tick} /> {stats.buffer.toFixed(2)} s</>],
    ...(live
      ? ([
          ["Live Latency", <><Chart bands="latency" value={stats.latency} tick={stats.tick} /> {stats.latency.toFixed(2)}s</>],
          ["Live Mode", `${live.dvr ? "" : "Windowed, "}${LIVE_MODE[live.latency]}, seq ${stats.sequence}`],
        ] as [string, React.ReactNode][])
      : []),
    ["Mystery Text", stats.mystery],
    ["Date", stats.date],
  ];

  return (
    <div className="absolute top-2.5 left-2.5 z-[60] max-w-[calc(100%-20px)] overflow-hidden bg-[rgba(28,28,28,0.8)] py-[5px] pr-8 text-[11px] leading-[14px] text-white" onClick={(e) => e.stopPropagation()}>
      <button title="close" className="absolute top-[5px] right-[5px] px-1 text-[11px]" onClick={onClose}>
        [X]
      </button>
      {rows.map(([k, v]) => (
        <div key={k} className="flex py-px whitespace-nowrap">
          <div className="w-[121px] shrink-0 pr-[0.5em] text-right font-medium">{k}</div>
          <div>{v}</div>
        </div>
      ))}
    </div>
  );
}
