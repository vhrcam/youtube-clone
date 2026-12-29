"use client";

import Link from "next/link";
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { FullscreenIcon, VolumeHighIcon, VolumeMutedIcon } from "@/components/player/icons";
import { openFeedback } from "@/components/shell/FeedbackPanel";
import { toast } from "@/components/Toast";
import { sharePlayable } from "@/components/watch/events";
import { ShareIcon } from "@/components/watch/icons";
import { Confirm } from "@/components/watch/Modal";
import { deletePlayable, savePlayable, startPlayable } from "@/lib/actions/playables";
import type { Playable } from "@/lib/playables";
import { type Game, H, type Make, makeSound } from "./engine";
import GameInfo from "./GameInfo";
import { goldenCrust } from "./games/goldenCrust";
import { lanternTide } from "./games/lanternTide";
import { levelBest } from "./games/levelBest";

const GAMES: Record<string, Make> = { "golden-crust": goldenCrust, "lantern-tide": lanternTide, "level-best": levelBest };
const PLAY_KEYS = /^(Space|Enter|Arrow\w+|Digit[1-9])$/;
const round = "grid size-10 place-items-center rounded-full bg-chip hover:bg-chip-hover";

type Phase = "ready" | "playing" | "paused" | "ending" | "over";

function Overlay({ title, action, onAction, children }: { title: string; action: string; onAction: () => void; children?: React.ReactNode }) {
  return (
    <div className="absolute inset-0 grid place-items-center overflow-y-auto bg-black/50 p-6 text-center text-white">
      <div className="max-w-[420px]">
        <h1 className="text-4xl leading-[50px] font-bold">{title}</h1>
        {children}
        <button onClick={onAction} className="mt-6 h-11 rounded-full bg-white px-8 text-base font-medium text-[#0f0f0f] hover:bg-[#e5e5e5]">
          {action}
        </button>
      </div>
    </div>
  );
}

export default function GamePlayer({ game, best: saved }: { game: Playable; best: number }) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const running = useRef<Game | null>(null);
  const silent = useRef(false);
  const sound = useRef<ReturnType<typeof makeSound> | null>(null);
  const ending = useRef(0);
  const [phase, setPhase] = useState<Phase>("ready");
  const [points, setPoints] = useState(0);
  const [reason, setReason] = useState("");
  const [best, setBest] = useState(saved);
  const [muted, setMuted] = useState(false);
  const [menu, setMenu] = useState(false);
  const [dialog, setDialog] = useState<"info" | "progress" | null>(null);
  const closeMenu = useCallback(() => setMenu(false), []);
  const closeDialog = useCallback(() => setDialog(null), []);
  const menuBox = useDismiss<HTMLDivElement>(menu, closeMenu);

  const load = () => {
    let total = 0;
    sound.current ??= makeSound(() => silent.current);
    running.current = GAMES[game.id]({
      sound: sound.current,
      score: (n) => setPoints((total = n)),
      over: (why) => {
        setPhase("ending");
        setReason(why);
        setBest((b) => Math.max(b, total));
        void savePlayable(game.id, total);
        ending.current = window.setTimeout(() => setPhase("over"), 1100);
      },
    });
  };

  const start = () => {
    load();
    setPoints(0);
    setPhase("playing");
    void startPlayable(game.id);
  };

  const pause = () => {
    if (phase !== "playing") return;
    running.current?.up?.();
    setPhase("paused");
  };

  const draw = useEffectEvent((ctx: CanvasRenderingContext2D, dt: number) => {
    const scale = ctx.canvas.height / H;
    if (!scale) return;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    running.current?.frame(ctx, phase === "paused" ? 0 : dt, ctx.canvas.width / scale, phase === "playing");
  });
  const prepare = useEffectEvent(load);
  const leave = useEffectEvent(pause);
  const onKey = useEffectEvent((e: KeyboardEvent, pressed: boolean) => {
    const target = e.target instanceof Element ? e.target : document.body;
    if (e.metaKey || e.ctrlKey || e.altKey || !PLAY_KEYS.test(e.code) || target.closest("a, button, input, textarea, [role='dialog'], [role='menu']")) return;
    e.preventDefault();
    if (e.repeat) return;
    if (phase === "playing" || !pressed) return running.current?.key?.(e.code, pressed);
    if (e.code !== "Space" && e.code !== "Enter") return;
    if (phase === "paused") setPhase("playing");
    else if (phase !== "ending") start();
  });

  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext("2d")!;
    let frame = 0;
    let last = performance.now();
    prepare();
    const observer = new ResizeObserver(([{ contentRect }]) => {
      el.width = Math.round(contentRect.width * devicePixelRatio);
      el.height = Math.round(contentRect.height * devicePixelRatio);
    });
    const tick = (now: number) => {
      draw(ctx, Math.min((now - last) / 1000, 1 / 30));
      last = now;
      frame = requestAnimationFrame(tick);
    };
    const down = (e: KeyboardEvent) => onKey(e, true);
    const up = (e: KeyboardEvent) => onKey(e, false);
    const hide = () => leave();
    observer.observe(el);
    frame = requestAnimationFrame(tick);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", hide);
    document.addEventListener("visibilitychange", hide);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(ending.current);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", hide);
      document.removeEventListener("visibilitychange", hide);
      sound.current?.close();
      sound.current = null;
      setPhase("ready");
    };
  }, []);

  const at = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) * H) / r.height, ((e.clientY - r.top) * H) / r.height];
  };
  const run = (fn: () => void) => () => {
    closeMenu();
    fn();
  };

  return (
    <div className="no-guide flex h-[calc(100dvh-56px)] flex-col px-6 max-[600px]:px-0">
      <div ref={stage} className="relative min-h-0 flex-1 overflow-hidden rounded-xl bg-black select-none max-[600px]:rounded-none">
        <canvas
          ref={canvas}
          aria-label={game.title}
          className="absolute inset-0 size-full touch-none"
          onPointerDown={(e) => {
            if (phase !== "playing") return;
            e.currentTarget.setPointerCapture(e.pointerId);
            running.current?.down?.(...at(e));
          }}
          onPointerMove={(e) => running.current?.move?.(...at(e))}
          onPointerUp={() => running.current?.up?.()}
          onPointerCancel={() => running.current?.up?.()}
        />
        {phase !== "ready" && phase !== "over" && (
          <p className="pointer-events-none absolute top-4 left-4 rounded-xl bg-black/40 px-4 py-2 text-white">
            <span className="block text-3xl leading-9 font-bold">{points}</span>
            <span className="text-xs leading-[18px]">Best {best}</span>
          </p>
        )}
        {phase === "ready" && (
          <Overlay title={game.title} action="Play" onAction={start}>
            <p className="mt-2 text-base leading-6">{game.how}</p>
          </Overlay>
        )}
        {phase === "paused" && <Overlay title="Paused" action="Continue" onAction={() => setPhase("playing")} />}
        {phase === "over" && (
          <Overlay title={String(points)} action="Play again" onAction={start}>
            <p className="text-base leading-6">
              {reason}
              <br />
              {points && points === best ? "Your best score" : `Best score ${best}`}
            </p>
          </Overlay>
        )}
      </div>
      <div className="flex h-16 shrink-0 items-center gap-3 max-[600px]:px-3">
        <Link href="/playables" className="mr-auto flex h-10 items-center gap-2 rounded-full bg-chip pr-4 pl-3 text-sm font-medium hover:bg-chip-hover">
          <Icon name="playables" />
          View all Playables
        </Link>
        <p className="sr-only" aria-live="polite">
          High score is {best}.
        </p>
        <button aria-label={muted ? "Unmute" : "Mute"} className={round} onClick={() => setMuted((silent.current = !muted))}>
          {muted ? <VolumeMutedIcon className="size-6" /> : <VolumeHighIcon className="size-6" />}
        </button>
        <button aria-label="Full screen" className={round} onClick={() => void stage.current?.requestFullscreen()}>
          <FullscreenIcon className="size-6" />
        </button>
        <div ref={menuBox} className="relative">
          <button
            aria-label="More"
            aria-haspopup="menu"
            aria-expanded={menu}
            className={round}
            onClick={() => {
              pause();
              setMenu(!menu);
            }}
          >
            <Icon name="moreHorizontal" />
          </button>
          {menu && (
            <MenuPanel className="right-0 bottom-full mb-2 w-[235px]">
              <MenuItem icon={<ShareIcon className="size-6" />} onClick={run(() => sharePlayable(game))}>
                Share
              </MenuItem>
              <MenuItem icon={<Icon name="history" />} onClick={run(() => (best ? setDialog("progress") : toast("You have no saved score in this game yet")))}>
                Manage game progress
              </MenuItem>
              <MenuItem icon={<Icon name="info" />} onClick={run(() => setDialog("info"))}>
                View game info
              </MenuItem>
              <MenuItem icon={<Icon name="feedback" />} onClick={run(openFeedback)}>
                Send feedback
              </MenuItem>
              <MenuItem icon={<Icon name="flag" />} onClick={run(() => window.open("https://support.google.com/youtube/answer/9996224", "_blank", "noreferrer"))}>
                Report legal issue
              </MenuItem>
            </MenuPanel>
          )}
        </div>
      </div>
      {dialog === "info" && <GameInfo game={game} onClose={closeDialog} />}
      {dialog === "progress" && (
        <Confirm
          title="Delete your best score?"
          action="Delete"
          onClose={closeDialog}
          onConfirm={async () => {
            await deletePlayable(game.id);
            setBest(0);
            toast("Best score deleted");
          }}
        >
          <p>
            Your best score in {game.title} is {best}. Once deleted, it can&apos;t be restored.
          </p>
        </Confirm>
      )}
    </div>
  );
}
