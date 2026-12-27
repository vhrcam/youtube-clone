"use client";

import { type ComponentProps, useState, useSyncExternalStore } from "react";
import { CheckIcon } from "@/components/player/icons";
import { keep, stored } from "@/components/player/store";
import { toast } from "@/components/Toast";
import { setInlinePlayback } from "@/components/video/inlinePlayback";
import { saveSetting } from "@/lib/actions/settings";
import type { Setting } from "@/lib/settings";

export function Checkbox(props: ComponentProps<"input">) {
  return (
    <span className="relative size-5 shrink-0">
      <input type="checkbox" {...props} className="peer block size-5 cursor-pointer appearance-none rounded-xs border-2 border-text checked:border-blue checked:bg-blue" />
      <CheckIcon className="pointer-events-none absolute inset-0 hidden text-bg peer-checked:block" />
    </span>
  );
}

type Look = { label: string; text?: string; kind?: "switch" | "checkbox" };

function Control({ on, onChange, label, text, kind = "switch" }: Look & { on: boolean; onChange: () => void }) {
  return (
    <label className="flex cursor-pointer items-start gap-[22px] py-3.5 text-sm leading-5">
      {kind === "switch" ? (
        <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={onChange} className="relative h-5 w-9 shrink-0">
          <span className="absolute inset-x-0 top-[3px] h-3.5 rounded-full bg-[#ccc] dark:bg-[#606060]" />
          <span className={`absolute top-0 size-5 rounded-full shadow transition-all ${on ? "left-4 bg-blue" : "left-0 bg-[#909090]"}`} />
        </button>
      ) : (
        <Checkbox checked={on} onChange={onChange} />
      )}
      <span>
        <span className={`block ${text ? "font-medium" : "text-muted"}`}>{label}</span>
        {text && <span className="block text-muted">{text}</span>}
      </span>
    </label>
  );
}

export default function SettingControl({ name, initial, ...look }: Look & { name: Setting; initial: boolean }) {
  const [on, setOn] = useState(initial);
  const change = async () => {
    setOn(!on);
    await saveSetting(name, !on);
    toast("Preference saved");
  };
  return <Control {...look} on={on} onChange={change} />;
}

const never = () => () => {};

export function BrowserSetting({ name, initial, save = (value) => keep(name, value), ...look }: Look & { name: string; initial: boolean; save?: (value: boolean) => void }) {
  const saved = useSyncExternalStore(never, () => stored(name, initial), () => initial);
  const [picked, setPicked] = useState<boolean | null>(null);
  const on = picked ?? saved;
  const change = () => {
    setPicked(!on);
    save(!on);
    toast("Preference saved");
  };
  return <Control {...look} on={on} onChange={change} />;
}

export const PreviewSetting = (look: Look) => <BrowserSetting {...look} name="player-previews" initial save={setInlinePlayback} />;
