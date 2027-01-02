"use client";

import { useState } from "react";
import BannerVideo from "@/components/channel/BannerVideo";
import { Icon } from "@/components/icons";
import type { Range, Storyboard } from "@/components/player/store";
import RangeStrip from "@/components/video/RangeStrip";
import { type BannerClip, MAX_BANNER, MIN_BANNER } from "@/lib/bannerTypes";
import { frameClock, parseFrameClock } from "../editor/clock";
import { openUpload } from "../events";
import StudioDialog from "../StudioDialog";
import { input, primary, secondary } from "../styles";
import { PickRow } from "./ImagePick";
import { type Video, VideoDialog } from "./SectionDialog";

export type BannerChoice = Video & { storyboard: Storyboard | null };

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

function Preview({ clip }: { clip: BannerClip }) {
  return (
    <div className="relative aspect-video w-full overflow-hidden bg-black">
      <BannerVideo {...clip} />
      <span className="absolute inset-x-0 top-0 h-[35.7%] bg-black/60" />
      <span className="absolute inset-x-0 bottom-0 h-[35.7%] bg-black/60" />
    </div>
  );
}

function Time({ label, value, onChange }: { label: string; value: number; onChange: (time: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    const time = draft === null ? null : parseFrameClock(draft);
    setDraft(null);
    if (time !== null) onChange(time);
  };
  return (
    <label className="flex items-center gap-2 text-sm text-muted">
      {label}
      <input
        value={draft ?? frameClock(value)}
        onChange={(e) => setDraft(e.target.value)}
        onFocus={(e) => e.target.select()}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className={`${input} h-9 w-24 text-center text-text tabular-nums`}
      />
    </label>
  );
}

function SegmentDialog({ video, clip, onClose, onSave }: { video: BannerChoice; clip: BannerClip | null; onClose: () => void; onSave: (clip: BannerClip) => void }) {
  const { id, duration } = video;
  const [range, setRange] = useState<Range>(clip ?? { start: 0, end: Math.min(duration, MAX_BANNER) });
  const [typed, setTyped] = useState(0);
  const type = (next: Range) => {
    setRange(next);
    setTyped(typed + 1);
  };
  const from = (time: number) => {
    const start = clamp(time, 0, duration - MIN_BANNER);
    type({ start, end: clamp(range.end, start + MIN_BANNER, Math.min(duration, start + MAX_BANNER)) });
  };
  const to = (time: number) => {
    const end = clamp(time, MIN_BANNER, duration);
    type({ start: clamp(range.start, Math.max(0, end - MAX_BANNER), end - MIN_BANNER), end });
  };
  return (
    <StudioDialog
      title="Choose a segment"
      width={720}
      scroll
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose} className={secondary}>
            Cancel
          </button>
          <button type="button" onClick={() => onSave({ id, ...range })} className={primary}>
            Save
          </button>
        </>
      }
    >
      <div className="mx-auto max-w-[min(100%,calc((100vh-400px)*16/9))] overflow-hidden rounded-xl">
        <Preview clip={{ id, ...range }} />
      </div>
      <p className="mt-3 mb-4 text-sm text-muted">
        Choose {MIN_BANNER} to {MAX_BANNER} seconds to play on a loop. The bright part is what shows across the top of your channel.
      </p>
      <RangeStrip key={typed} duration={duration} storyboard={video.storyboard} sel={range} min={MIN_BANNER} max={MAX_BANNER} onChange={setRange} />
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <Time label="Start" value={range.start} onChange={from} />
        <span className="text-sm text-muted tabular-nums">{(range.end - range.start).toFixed(1)} seconds</span>
        <Time label="End" value={range.end} onChange={to} />
      </div>
    </StudioDialog>
  );
}

export default function BannerVideoPick({ value, videos, head, onChange }: { value: BannerClip | null; videos: BannerChoice[]; head: React.ReactNode; onChange: (clip: BannerClip | null) => void }) {
  const [picking, setPicking] = useState(false);
  const [editing, setEditing] = useState<BannerChoice | null>(null);
  const current = videos.find((v) => v.id === value?.id);
  return (
    <>
      <PickRow
        title="Banner"
        help="This video will play across the top of your channel"
        head={head}
        spec="Choose a public or unlisted horizontal (16:9) video from your channel, then the 6 to 30 seconds to play. It loops without sound on computers and phones. TVs show your banner image."
        preview={value ? <Preview key={value.id} clip={value} /> : <Icon name="trailer" size={36} className="text-muted" />}
        buttons={
          <>
            <button type="button" onClick={() => setPicking(true)} className={secondary}>
              {value ? "Change video" : "Select"}
            </button>
            {current && (
              <button type="button" onClick={() => setEditing(current)} className={secondary}>
                Edit
              </button>
            )}
            {value && (
              <button type="button" onClick={() => onChange(null)} className={secondary}>
                Remove
              </button>
            )}
          </>
        }
      >
        {current && <p className="mt-2 line-clamp-2 text-sm">{current.title}</p>}
      </PickRow>
      {picking && (
        <VideoDialog
          title="Choose a video"
          videos={videos}
          note="Videos made for kids and age-restricted videos can't be used as a banner."
          empty="Upload a horizontal video that's at least 6 seconds long, then publish it as public or unlisted"
          onClose={() => setPicking(false)}
          onPick={(video) => {
            setPicking(false);
            setEditing(videos.find((v) => v.id === video.id)!);
          }}
          actions={
            <button type="button" onClick={() => openUpload()} className={secondary}>
              Upload video
            </button>
          }
        />
      )}
      {editing && (
        <SegmentDialog
          video={editing}
          clip={value?.id === editing.id ? value : null}
          onClose={() => setEditing(null)}
          onSave={(clip) => {
            onChange(clip);
            setEditing(null);
          }}
        />
      )}
    </>
  );
}
