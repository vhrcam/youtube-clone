"use client";

import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { type AudioLanguage, firstCaption } from "./audio";
import { CAPTION_OPTIONS, type CaptionStyle } from "./captionStyle";
import * as I from "./icons";
import Slider from "./Slider";
import type { Caption } from "./store";

export type Panel = "main" | "speed" | "quality" | "audio" | "captions" | "translate" | "options" | "sleep" | keyof CaptionStyle;
export type Sleep = { end: number; minutes: number } | "end" | null;
export type Level = { height: number; fps: number; index: number };

type Props = {
  panel: Panel;
  setPanel: (panel: Panel | null) => void;
  width: number;
  maxHeight: number;
  levels: Level[];
  level: number;
  auto: Level | undefined;
  setLevel: (index: number) => void;
  rate: number;
  setRate: (rate: number) => void;
  faster: "on" | "upsell" | null;
  onFaster: () => void;
  languages: AudioLanguage[];
  language: string;
  setLanguage: (lang: string) => void;
  captions: Caption[];
  caption: string | null;
  captionTo: AudioLanguage | null;
  setCaption: (lang: string | null, to?: AudioLanguage | null) => void;
  captionStyle: CaptionStyle;
  setCaptionStyle: (patch: Partial<CaptionStyle> | null) => void;
  sleep: Sleep;
  setSleep: (sleep: Sleep) => void;
  left: number;
  stable: boolean;
  setStable: (on: boolean) => void;
  boost: boolean;
  setBoost: (on: boolean) => void;
  ambient: boolean | null;
  setAmbient: (on: boolean) => void;
  live?: boolean;
  premium: "on" | "upsell" | null;
  enhanced: boolean;
  setEnhanced: (on: boolean) => void;
};

const SPEEDS = [1, 1.25, 1.5, 1.75, 2, 3];
const SLEEP = [10, 15, 20, 30, 45, 60];

const qualityLabel = ({ height, fps }: Level) => `${height}p${fps > 30 ? fps : ""}`;

function Quality({ level }: { level: Level }) {
  const badge = level.height >= 2160 ? "4K" : level.height >= 720 ? "HD" : "";
  return (
    <>
      {qualityLabel(level)}
      {badge && <sup className="ml-0.5 text-[10px] font-medium">{badge}</sup>}
    </>
  );
}

export function moveFocus(e: KeyboardEvent<HTMLElement>) {
  if (e.defaultPrevented || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
  e.preventDefault();
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>("[role^=menuitem], button")];
  const at = items.indexOf(e.target as HTMLElement);
  items.at(e.key === "ArrowDown" ? (at + 1) % items.length : Math.max(at, 0) - 1)?.focus();
}

export default function SettingsMenu(p: Props) {
  const menu = useRef<HTMLDivElement>(null);
  const byKey = useRef(false);
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  const picked = p.levels.find((l) => l.index === p.level);
  const close = () => p.setPanel(null);
  const back = () => p.setPanel("main");
  const option = CAPTION_OPTIONS.find((o) => o.key === p.panel);
  const [now, setNow] = useState(Date.now);
  const [targets, setTargets] = useState<[lang: string, name: string][]>([]);
  const track = p.captions.find((c) => c.lang === p.caption);
  const translated = track && p.captionTo && `${track.label} >> ${p.captionTo.name}`;
  const source = p.caption ?? firstCaption(p.captions, true)?.lang;
  const videoLeft = Math.ceil(p.left / 60);
  const fastest = p.faster === "on" ? 4 : 2;
  const speeds = SPEEDS.filter((s) => (s !== 1.75 || p.width >= 1900) && (s !== 3 || (p.faster && p.width >= 680)));
  useEffect(
    () => () => {
      if (byKey.current) opener?.focus({ preventScroll: true });
    },
    [opener],
  );

  useEffect(() => {
    const first = ["[aria-checked=true]", "[role^=menuitem]", "button"].map((s) => menu.current!.querySelector<HTMLElement>(s)).find(Boolean);
    first?.focus({ preventScroll: true });
  }, [p.panel]);

  useEffect(() => {
    if (p.panel !== "captions" || !source) return;
    import("@/lib/subtitleTranslation").then((t) => t.targetsFrom(source)).then(setTargets, () => {});
  }, [p.panel, source]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    byKey.current = true;
    moveFocus(e);
    if (e.defaultPrevented) return;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowLeft" && p.panel !== "main") menu.current!.querySelector("button")!.click();
    else if ((e.key === "Enter" || e.key === " ") && target.matches("[role^=menuitem]")) target.click();
    else return;
    e.preventDefault();
  };

  const sleepLeft = p.sleep === "end" ? videoLeft : p.sleep ? Math.round((p.sleep.end - now) / 60000) : null;

  return (
    <div
      ref={menu}
      className="absolute right-3 bottom-[62px] z-[70] max-w-[calc(100%-24px)] overflow-x-hidden overflow-y-auto rounded-xl bg-black/60 text-sm leading-[18px] text-[#eee] no-scrollbar"
      style={{ maxHeight: p.maxHeight }}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={() => (byKey.current = false)}
      onKeyDown={onKeyDown}
    >
      {p.panel === "main" && (
        <div className="grid w-max grid-cols-[56px_auto_auto] p-2">
          <Item icon={<I.StableVolumeIcon />} label="Stable Volume" onClick={() => p.setStable(!p.stable)}>
            <Toggle on={p.stable} />
          </Item>
          <Item icon={<I.VoiceBoostIcon />} label="Voice boost" onClick={() => p.setBoost(!p.boost)}>
            <Toggle on={p.boost} />
          </Item>
          {p.ambient !== null && (
            <Item icon={<I.AmbientIcon />} label="Ambient mode" onClick={() => p.setAmbient(!p.ambient)}>
              <Toggle on={p.ambient} />
            </Item>
          )}
          {p.languages.length > 1 && (
            <Item icon={<I.AudioTrackIcon />} label="Audio track" onClick={() => p.setPanel("audio")} more>
              {p.languages.find((l) => l.lang === p.language)?.name}
            </Item>
          )}
          {p.captions.length > 0 && (
            <Item icon={<I.CaptionsIcon />} label="Subtitles/CC" onClick={() => p.setPanel("captions")} more>
              {translated || (track?.label ?? "Off")}
            </Item>
          )}
          <Item icon={<I.SleepTimerIcon />} label="Sleep timer" onClick={() => p.setPanel("sleep")} more>
            {sleepLeft === null ? "Off" : `${sleepLeft} min left`}
          </Item>
          {!p.live && (
            <Item icon={<I.SpeedIcon />} label="Playback speed" onClick={() => p.setPanel("speed")} more>
              {p.rate === 1 ? "Normal" : String(p.rate)}
            </Item>
          )}
          {p.levels.length > 0 && (
            <Item icon={<I.QualityIcon />} label="Quality" onClick={() => p.setPanel("quality")} more>
              {p.level === -1 ? (
                <>Auto {p.auto && <>({qualityLabel(p.auto)})</>}</>
              ) : p.enhanced ? (
                "1080p Premium"
              ) : (
                picked && <Quality level={picked} />
              )}
            </Item>
          )}
        </div>
      )}

      {p.panel === "speed" && (
        <div className={speeds.length > 5 ? "w-[390px]" : "w-[330px]"}>
          <Header title="Playback speed" back={back} />
          <div className="px-4 pt-6 pb-4">
            <div className="relative mx-auto w-fit text-lg leading-[22px] font-black">
              {p.rate > 2 && <I.PremiumIcon className="absolute right-full mr-2 h-[22px] w-6" />}
              {p.rate.toFixed(2)}x
            </div>
            <div className="mt-6 flex h-8 items-center gap-4">
              <Round label="Decrease playback speed 0.05" onClick={() => p.setRate(Math.max(0.25, round(p.rate - 0.05)))}>
                -
              </Round>
              <Slider
                label="Playback speed"
                className="flex-1 text-white"
                value={(p.rate - 0.25) / (fastest - 0.25)}
                onChange={(v) => p.setRate(round(0.25 + v * (fastest - 0.25)))}
              />
              <Round label="Increase playback speed 0.05" onClick={() => p.setRate(Math.min(fastest, round(p.rate + 0.05)))}>
                +
              </Round>
            </div>
            <div className="mt-6 flex gap-2">
              {speeds.map((s) => (
                <div key={s} className="flex flex-1 flex-col items-center gap-1">
                  <button
                    className={`flex h-8 w-full items-center justify-center gap-1 rounded-2xl text-xs font-medium ${p.rate === s ? "bg-white text-[#0f0f0f]" : "bg-white/10 hover:bg-white/20"}`}
                    onClick={() => (s > fastest ? p.onFaster() : p.setRate(s))}
                  >
                    {s > fastest && <I.PremiumIcon className="size-3.5" />}
                    {s % 1 ? s : s.toFixed(1)}
                  </button>
                  <span className="h-3.5 text-[10px] leading-[14px] text-white/70">{s === 1 ? "Normal" : ""}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {p.panel === "quality" && (
        <div className="w-[251px]">
          <Header title="Quality" back={back} />
          <div className="p-2">
            {p.premium && p.levels.some((l) => l.height === 1080) && (
              <Choice checked={p.enhanced} onClick={() => (p.setEnhanced(true), close())}>
                <div>1080p Premium</div>
                <div className="text-xs leading-4 text-white/70">Enhanced bitrate</div>
              </Choice>
            )}
            {p.levels.map((l) => (
              <Choice key={l.index} checked={p.level === l.index && !p.enhanced} onClick={() => (p.setLevel(l.index), close())}>
                <Quality level={l} />
              </Choice>
            ))}
            <Choice checked={p.level === -1} onClick={() => (p.setLevel(-1), close())}>
              Auto
            </Choice>
          </div>
        </div>
      )}

      {p.panel === "audio" && (
        <div className="w-[251px]">
          <Header title="Audio track" back={back} />
          <div className="p-2">
            {p.languages.map((l) => (
              <Choice key={l.lang} checked={l.lang === p.language} onClick={() => (p.setLanguage(l.lang), back())}>
                {l.name}
              </Choice>
            ))}
          </div>
        </div>
      )}

      {p.panel === "captions" && (
        <div className="w-[251px]">
          <Header title="Subtitles/CC" back={back}>
            <button className="ml-auto h-10 px-2.5 text-xs underline" onClick={() => p.setPanel("options")}>
              Options
            </button>
          </Header>
          <div className="p-2">
            <Choice checked={!p.caption} onClick={() => (p.setCaption(null), back())}>
              Off
            </Choice>
            {p.captions.map((c) => (
              <Choice key={c.lang} checked={p.caption === c.lang && !translated} onClick={() => (p.setCaption(c.lang), back())}>
                {c.label}
              </Choice>
            ))}
            {translated && (
              <Choice checked onClick={back}>
                {translated}
              </Choice>
            )}
            {targets.length > 0 && (
              <Choice checked={false} onClick={() => p.setPanel("translate")}>
                Auto-translate
              </Choice>
            )}
          </div>
        </div>
      )}

      {p.panel === "translate" && (
        <div className="w-[251px]">
          <Header title="Auto-translate" back={() => p.setPanel("captions")} />
          <div className="p-2">
            {targets.map(([lang, name]) => (
              <Choice key={lang} checked={p.captionTo?.lang === lang} onClick={() => (p.setCaption(source!, { lang, name }), back())}>
                {name}
              </Choice>
            ))}
          </div>
        </div>
      )}

      {p.panel === "options" && (
        <div className="w-max">
          <Header title="Options" back={() => p.setPanel("captions")} />
          <div className="grid grid-cols-[28px_auto_auto] p-2">
            {CAPTION_OPTIONS.map((o) => (
              <Item key={o.key} label={o.title} onClick={() => p.setPanel(o.key)} more>
                {o.options.find((x) => x.value === p.captionStyle[o.key])?.text}
              </Item>
            ))}
            <Item label="Reset" onClick={() => p.setCaptionStyle(null)} />
          </div>
        </div>
      )}

      {option && (
        <div className="w-[251px]">
          <Header title={option.title} back={() => p.setPanel("options")} />
          <div className="p-2">
            {option.options.map((x) => (
              <Choice key={x.text} checked={p.captionStyle[option.key] === x.value} onClick={() => p.setCaptionStyle({ [option.key]: x.value })}>
                {x.text}
              </Choice>
            ))}
          </div>
        </div>
      )}

      {p.panel === "sleep" && (
        <div className="w-[251px]">
          <Header title="Sleep timer" back={back} />
          <div className="p-2">
            <Choice checked={p.sleep === null} onClick={() => (p.setSleep(null), back())}>
              Off
            </Choice>
            {SLEEP.map((m) => (
              <Choice
                key={m}
                checked={typeof p.sleep === "object" && p.sleep?.minutes === m}
                onClick={() => (p.setSleep({ end: Date.now() + m * 60000, minutes: m }), setNow(Date.now()), back())}
              >
                {`${m} minutes`}
              </Choice>
            ))}
            <Choice checked={p.sleep === "end"} onClick={() => (p.setSleep("end"), back())}>
              <div>End of video</div>
              <div className="text-[12.74px] leading-4 text-[#ccc]">{videoLeft} min</div>
            </Choice>
          </div>
        </div>
      )}
    </div>
  );
}

const round = (n: number) => Math.round(n * 20) / 20;

function Item({ icon, label, onClick, more, children }: { icon?: ReactNode; label: string; onClick: () => void; more?: boolean; children?: ReactNode }) {
  return (
    <div role="menuitem" tabIndex={0} className="col-span-3 grid h-12 cursor-pointer grid-cols-subgrid items-center rounded-lg hover:bg-white/10" onClick={onClick}>
      <div className="grid place-items-center pr-2 [&>svg]:size-6">{icon}</div>
      <div className="pr-[15px] whitespace-nowrap">{label}</div>
      <div className="flex items-center justify-end pr-2 pl-[15px] whitespace-nowrap text-white/70">
        {children}
        {more && <I.ChevronRightIcon className="size-6" />}
      </div>
    </div>
  );
}

export function Toggle({ on }: { on: boolean }) {
  return (
    <div className={`relative h-6 w-10 rounded-xl transition-colors ${on ? "bg-white/30" : "bg-white/10"}`}>
      <div className={`absolute top-0.5 left-0.5 size-5 rounded-full transition-transform ${on ? "translate-x-4 bg-white" : "bg-[#bdbdbd]"}`} />
    </div>
  );
}

function Header({ title, back, children }: { title: string; back: () => void; children?: ReactNode }) {
  return (
    <div className="flex h-[57px] items-center gap-2 border-b border-white/20 px-2">
      <button aria-label="Back to previous menu" className="grid size-8 place-items-center rounded-full hover:bg-white/10" onClick={back}>
        <I.BackIcon className="size-8" />
      </button>
      <span className="text-xs font-medium">{title}</span>
      {children}
    </div>
  );
}

function Choice({ checked, onClick, children }: { checked: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <div
      role="menuitemradio"
      aria-checked={checked}
      tabIndex={0}
      className="flex h-12 cursor-pointer items-center rounded-lg pr-4 hover:bg-white/10"
      onClick={onClick}
    >
      <div className="grid w-[35px] shrink-0 place-items-center">{checked && <I.CheckIcon className="size-5" />}</div>
      <div>{children}</div>
    </div>
  );
}

function Round({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button aria-label={label} className="grid size-8 shrink-0 place-items-center rounded-full bg-white/10 text-xl hover:bg-white/20" onClick={onClick}>
      {children}
    </button>
  );
}
