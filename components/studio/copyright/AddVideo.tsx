"use client";

import { useState, useTransition } from "react";
import { findReported } from "@/lib/actions/copyright";
import type { PickVideo } from "@/lib/actions/endscreens";
import { type Reported, type Work, WORKS } from "@/lib/copyrightTypes";
import { formatDuration } from "@/lib/format";
import { Radio } from "../DetailsForm";
import { VideoPicker } from "../EditorParts";
import Select from "../Select";
import StudioDialog from "../StudioDialog";
import { primary, secondary } from "../styles";
import { Line } from "./AddressFields";
import VideoCell from "./VideoCell";

const TYPES = Object.entries(WORKS) as [Work["type"], string][];
const heading = "text-base font-medium";
const seconds = (text: string) => (/^\d+(:[0-5]?\d){0,2}$/.test(text.trim()) ? text.split(":").reduce((t, n) => t * 60 + Number(n), 0) : null);

export default function AddVideo({ video, videos, onSave, onClose }: { video: Reported | null; videos: PickVideo[]; onSave: (video: Reported) => void; onClose: () => void }) {
  const [type, setType] = useState<Work["type"]>(video?.work.type ?? "video");
  const [title, setTitle] = useState(video?.work.title ?? "");
  const [link, setLink] = useState(video?.work.link ?? "");
  const [originalId, setOriginalId] = useState(video?.originalId ?? null);
  const [target, setTarget] = useState(video ? `youtube.com/watch?v=${video.id}` : "");
  const [found, setFound] = useState<Omit<Reported, "work" | "originalId"> | null>(video);
  const [timed, setTimed] = useState(video?.work.from != null);
  const [from, setFrom] = useState(formatDuration(video?.work.from ?? 0));
  const [to, setTo] = useState(formatDuration(video?.work.to ?? video?.duration ?? 0));
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const own = type === "video";
  const [a, b] = [seconds(from), seconds(to)];
  const goodTimes = !timed || (a !== null && b !== null && b > a && b <= Math.ceil(found?.duration ?? 0));
  const look = (text: string) => {
    setTarget(text);
    setFound(null);
    setError("");
    if (text.trim().length < 11) return;
    start(async () => {
      const result = await findReported(text);
      if ("error" in result) return setError(result.error);
      setFound(result);
      setTo(formatDuration(result.duration));
    });
  };
  return (
    <StudioDialog
      title={video ? "Edit video" : "Add video"}
      width={640}
      scroll
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose} className={secondary}>
            Cancel
          </button>
          <button
            type="button"
            disabled={!found || !title.trim() || !goodTimes || pending}
            onClick={() => onSave({ ...found!, work: { type, title, link: own ? "" : link, from: timed ? a : null, to: timed ? b : null }, originalId: own ? originalId : null })}
            className={primary}
          >
            {video ? "Save" : "Add"}
          </button>
        </>
      }
    >
      <h3 className={heading}>Your work</h3>
      <div className="mt-3 space-y-4">
        <Select
          label="Type of work"
          value={type}
          options={TYPES}
          onChange={(next) => {
            if (own !== (next === "video")) setTitle("");
            setOriginalId(null);
            setType(next);
          }}
        />
        {own ? (
          <div className="flex items-center justify-between gap-4">
            <p className="min-w-0 truncate text-sm">{title || <span className="text-muted">Choose the video that was copied</span>}</p>
            <button type="button" onClick={() => setPicking(true)} className={secondary}>
              {title ? "Change" : "Select video"}
            </button>
          </div>
        ) : (
          <>
            <Line label="Title of your work (required)" value={title} onChange={setTitle} />
            <Line label="Link to your work" value={link} max={500} placeholder="https://" onChange={setLink} />
          </>
        )}
      </div>
      <h3 className={`${heading} mt-7`}>Video to remove</h3>
      <div className="mt-3 space-y-4">
        <Line label="YouTube video link (required)" value={target} max={500} onChange={look} />
        {error && <p className="text-sm text-[#cc0000] dark:text-[#ff4e45]">{error}</p>}
        {found && <VideoCell title={found.title} by={found.channel} thumbnail={found.thumbnail} duration={found.duration} />}
      </div>
      <h3 className={`${heading} mt-7`}>Where does your content appear?</h3>
      <div className="mt-2">
        <Radio checked={!timed} onChange={() => setTimed(false)} label="Entire video" />
        <Radio checked={timed} onChange={() => setTimed(true)} label="Timestamps" />
        {timed && (
          <div className="mt-2 ml-9 flex items-center gap-3">
            <Line label="Start" value={from} max={8} onChange={setFrom} className="w-28" />
            <Line label="End" value={to} max={8} onChange={setTo} className="w-28" />
          </div>
        )}
      </div>
      {picking && (
        <StudioDialog title="Your videos" scroll onClose={() => setPicking(false)}>
          <VideoPicker
            own
            options={{ videos }}
            value={originalId ?? undefined}
            onPick={(v) => {
              setOriginalId(v.id);
              setTitle(v.title);
              setPicking(false);
            }}
          />
        </StudioDialog>
      )}
    </StudioDialog>
  );
}
