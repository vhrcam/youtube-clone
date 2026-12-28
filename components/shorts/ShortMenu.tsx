"use client";

import { type ReactNode, useCallback, useState } from "react";
import { MenuPanel, useDismiss } from "@/components/Menu";
import type { AudioLanguage } from "@/components/player/audio";
import { CheckIcon } from "@/components/player/icons";
import Slider from "@/components/player/Slider";
import { openFeedback } from "@/components/shell/FeedbackPanel";
import { ChevronRightIcon, DislikeFilledIcon, DislikeIcon, MoreVertIcon } from "@/components/watch/icons";
import { AudioTrackIcon, CaptionsIcon, DescriptionIcon, FeedbackIcon, FullscreenIcon, ReportIcon, SpeedIcon } from "./icons";

const SPEEDS = [1, 1.25, 1.5, 1.75, 2];
const ROW = "flex h-10 w-full items-center px-4 text-sm whitespace-nowrap hover:bg-hover";
const ROUND = "grid size-8 shrink-0 place-items-center rounded-full bg-chip text-xl hover:bg-chip-hover";

type Props = {
  signedIn: boolean;
  disliked: boolean;
  rate: number;
  captions: { lang: string; label: string }[];
  caption: string;
  onCaption: (lang: string) => void;
  languages: AudioLanguage[];
  language: string;
  onLanguage: (lang: string) => void;
  onDescription: () => void;
  onDislike: () => void;
  onFullscreen: () => void;
  onRate: (rate: number) => void;
  onReport: () => void;
};

function Item({ icon, value, onClick, children }: { icon: ReactNode; value?: string; onClick: () => void; children: string }) {
  return (
    <button role="menuitem" className={ROW} onClick={onClick}>
      <span className="mr-3 size-6 shrink-0 [&>svg]:size-6">{icon}</span>
      <span className="flex-1 text-left">{children}</span>
      {value !== undefined && (
        <span className="ml-3 flex items-center text-xs leading-[18px] text-muted">
          {value}
          <ChevronRightIcon className="size-4 text-text" />
        </span>
      )}
    </button>
  );
}

function Speed({ rate, onRate }: { rate: number; onRate: (rate: number) => void }) {
  const set = (value: number) => onRate(Math.min(2, Math.max(0.25, Math.round(value * 20) / 20)));
  return (
    <div className="w-[327px] py-3">
      <div className="text-center text-lg leading-6 font-bold">{rate}x</div>
      <div className="mt-6 flex h-8 items-center gap-[18px] px-[18px]">
        <button aria-label="Decrease playback speed" className={ROUND} onClick={() => set(rate - 0.05)}>
          −
        </button>
        <Slider label="Playback speed" thumb={20} className="flex-1" value={(rate - 0.25) / 1.75} onChange={(v) => set(0.25 + v * 1.75)} />
        <button aria-label="Increase playback speed" className={ROUND} onClick={() => set(rate + 0.05)}>
          +
        </button>
      </div>
      <div className="mt-6 flex gap-2 px-4">
        {SPEEDS.map((s) => (
          <div key={s} className="flex-1 text-center">
            <button className="h-8 w-full rounded-full bg-chip text-xs font-medium hover:bg-chip-hover" onClick={() => set(s)}>
              {s % 1 ? s : s.toFixed(1)}
            </button>
            <div className="mt-1 h-4 text-[10px] leading-4 text-muted">{s === 1 && "Normal"}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

type Option = [value: string, label: string];

function Choices({ title, options, value, onPick }: { title: string; options: Option[]; value: string; onPick: (value: string) => void }) {
  return (
    <>
      <h2 className="border-b border-divider px-4 pt-3 pb-[11px] text-lg leading-6 font-bold">{title}</h2>
      <div className="max-h-[220px] overflow-y-auto">
        {options.map(([key, label]) => (
          <button key={key} role="menuitemradio" aria-checked={key === value} className={ROW} onClick={() => onPick(key)}>
            <span className="mr-3 size-6 shrink-0">{key === value && <CheckIcon className="size-6" />}</span>
            {label}
          </button>
        ))}
      </div>
    </>
  );
}

const labelOf = (options: Option[], value: string) => options.find(([key]) => key === value)?.[1] ?? "";

export default function ShortMenu({ signedIn, disliked, rate, captions, caption, onCaption, languages, language, onLanguage, onDescription, onDislike, onFullscreen, onRate, onReport }: Props) {
  const [open, setOpen] = useState<"menu" | "captions" | "audio" | "speed" | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const ref = useDismiss<HTMLDivElement>(open !== null, close);
  const run = (fn: () => void) => () => {
    close();
    fn();
  };
  const subtitles: Option[] = [["off", "Off"], ...captions.map((c): Option => [c.lang, c.label])];
  const tracks = languages.map((l): Option => [l.lang, l.name]);

  return (
    <div ref={ref} className="relative">
      <button aria-label="More actions" aria-haspopup="menu" aria-expanded={open !== null} className="grid size-12 place-items-center" onClick={() => setOpen(open ? null : "menu")}>
        <MoreVertIcon className="size-6" />
      </button>
      {open && (
        <MenuPanel className={`top-full left-0 mt-2 w-max min-w-64 text-text ${open === "audio" || open === "captions" ? "pt-0" : ""}`}>
          {open === "speed" ? (
            <Speed rate={rate} onRate={onRate} />
          ) : open === "audio" ? (
            <Choices title="Audio Track" options={tracks} value={language} onPick={(lang) => run(() => onLanguage(lang))()} />
          ) : open === "captions" ? (
            <Choices title="Captions" options={subtitles} value={caption} onPick={(lang) => run(() => onCaption(lang))()} />
          ) : (
            <>
              <Item icon={<DescriptionIcon />} onClick={run(onDescription)}>
                Description
              </Item>
              {captions.length > 0 && (
                <Item icon={<CaptionsIcon />} value={labelOf(subtitles, caption)} onClick={() => setOpen("captions")}>
                  Captions
                </Item>
              )}
              {signedIn && (
                <Item icon={disliked ? <DislikeFilledIcon /> : <DislikeIcon />} onClick={run(onDislike)}>
                  Dislike
                </Item>
              )}
              <Item icon={<FullscreenIcon />} onClick={run(onFullscreen)}>
                Full screen
              </Item>
              {tracks.length > 1 && (
                <Item icon={<AudioTrackIcon />} value={labelOf(tracks, language)} onClick={() => setOpen("audio")}>
                  Audio Track
                </Item>
              )}
              <Item icon={<SpeedIcon />} value={rate === 1 ? "Normal" : String(rate)} onClick={() => setOpen("speed")}>
                Playback speed
              </Item>
              <Item icon={<ReportIcon />} onClick={run(onReport)}>
                Report
              </Item>
              <Item icon={<FeedbackIcon />} onClick={run(openFeedback)}>
                Send feedback
              </Item>
            </>
          )}
        </MenuPanel>
      )}
    </div>
  );
}
