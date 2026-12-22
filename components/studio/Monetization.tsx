"use client";

import { Icon } from "@/components/icons";
import type { VideoAds } from "@/lib/adBreaks";
import { type AdState, MID_ROLL_SECONDS, RATINGS } from "@/lib/adTypes";
import { Box } from "./DetailsForm";

const STATES: Record<AdState, [label: string, color: string]> = {
  on: ["On", "text-[#2ba640]"],
  limited: ["Limited", "text-[#f9ab00]"],
  off: ["Off", "text-muted"],
};

export function AdsStatus({ state }: { state: AdState }) {
  const [label, color] = STATES[state];
  return (
    <span className="flex items-center gap-2">
      <Icon name="purchases" size={18} className={color} />
      {label}
    </span>
  );
}

export function AdsPick({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <Box label="Monetization">
      <select value={on ? "on" : "off"} onChange={(e) => onChange(e.target.value === "on")} className="mt-1 w-full bg-transparent text-[15px] outline-none">
        <option value="on" className="bg-studio-card">
          On
        </option>
        <option value="off" className="bg-studio-card">
          Off
        </option>
      </select>
    </Box>
  );
}

export function MidRolls({ ads, duration, onChange }: { ads: VideoAds; duration: number | null; onChange: (ads: VideoAds) => void }) {
  const long = duration == null || duration >= MID_ROLL_SECONDS;
  return (
    <label className={`flex items-start gap-3 ${long ? "cursor-pointer" : "text-muted"}`}>
      <input
        type="checkbox"
        disabled={!long}
        checked={long && (ads.auto || ads.breaks.length > 0)}
        onChange={(e) => onChange({ ...ads, auto: e.target.checked, breaks: [] })}
        className="mt-0.5 size-[18px] shrink-0 accent-blue"
      />
      <span>
        <span className="block text-[15px]">Place ads during video (mid-roll)</span>
        <span className="block text-[13px] text-muted">{duration != null && long ? "Ads can play at natural pauses in your video" : "For videos that are 8 minutes or longer"}</span>
      </span>
    </label>
  );
}

export function RatingForm({ value, onChange }: { value: string[] | null; onChange: (v: string[]) => void }) {
  const row = "flex cursor-pointer items-start gap-4 px-4 py-3 hover:bg-hover";
  const box = "mt-0.5 size-[18px] shrink-0 accent-blue";
  return (
    <fieldset>
      <legend className="text-[15px]">Do your video, title, thumbnail or description contain any of the following?</legend>
      <div className="mt-3 divide-y divide-studio-border rounded border border-studio-border">
        {RATINGS.map(([key, label, help]) => (
          <label key={key} className={row}>
            <input type="checkbox" checked={Boolean(value?.includes(key))} onChange={(e) => onChange(e.target.checked ? [...(value ?? []), key] : (value ?? []).filter((v) => v !== key))} className={box} />
            <span>
              <span className="block text-[15px]">{label}</span>
              <span className="block text-[13px] text-muted">{help}</span>
            </span>
          </label>
        ))}
        <label className={row}>
          <input type="checkbox" checked={value?.length === 0} onChange={() => onChange([])} className={box} />
          <span className="text-[15px]">None of the above</span>
        </label>
      </div>
    </fieldset>
  );
}

export function RatingResult({ rating, ageRestricted }: { rating: string[] | null; ageRestricted: boolean }) {
  const [icon, color, title, text] =
    ageRestricted || rating?.length
      ? (["purchases", "text-[#f9ab00]", "Limited or no ads", ageRestricted ? "Ads don't run on age-restricted videos." : "Most advertisers avoid videos like this, so it won't show ads."] as const)
      : rating
        ? (["check", "text-[#2ba640]", "Suitable for most advertisers", "Your video can show ads from any advertiser."] as const)
        : (["info", "text-muted", "Not rated yet", "Tell us what's in your video so advertisers know where their ads appear."] as const);
  return (
    <div className="flex items-start gap-3 rounded bg-studio-bg px-4 py-3">
      <Icon name={icon} className={`shrink-0 ${color}`} />
      <div>
        <p className="text-[15px]">{title}</p>
        <p className="text-[13px] text-muted">{text}</p>
      </div>
    </div>
  );
}
