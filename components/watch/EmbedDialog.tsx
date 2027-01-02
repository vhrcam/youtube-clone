"use client";

import { type ReactNode, useState } from "react";
import { countElement } from "@/components/player/tracking";
import { BRAND } from "@/lib/brand";
import { formatDuration } from "@/lib/format";
import Modal, { CloseButton } from "./Modal";

function parseTime(text: string) {
  const parts = text.trim().split(":");
  if (parts.length > 3 || parts.some((p) => !/^\d+$/.test(p))) return null;
  return parts.reduce((total, p) => total * 60 + Number(p), 0);
}

function Check({ checked, onChange, children }: { checked: boolean; onChange: (on: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center py-2 text-sm leading-5">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span className="grid size-5 shrink-0 place-items-center rounded-[2px] border-2 border-text peer-checked:border-blue peer-checked:bg-blue peer-focus-visible:ring-2 peer-focus-visible:ring-blue/40">
        {checked && (
          <svg viewBox="0 0 24 24" className="size-4 fill-bg" aria-hidden>
            <path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2Z" />
          </svg>
        )}
      </span>
      <span className="ml-4">{children}</span>
    </label>
  );
}

export default function EmbedDialog({ videoId, start, onClose }: { videoId: string; start?: number; onClose: () => void }) {
  const [startAt, setStartAt] = useState(false);
  const [time, setTime] = useState(Math.floor(start ?? 0));
  const [text, setText] = useState(formatDuration(start ?? 0));
  const [controls, setControls] = useState(true);
  const [privacy, setPrivacy] = useState(false);
  const query = [startAt && time > 0 && `start=${time}`, !controls && "controls=0", privacy && "privacy=1"].filter(Boolean).join("&");
  const src = `${location.origin}/embed/${videoId}${query ? `?${query}` : ""}`;
  const code = `<iframe width="560" height="315" src="${src}" title="${BRAND} video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;

  const commitTime = () => {
    const t = parseTime(text);
    if (t === null) return setText(formatDuration(time));
    setTime(t);
    setText(formatDuration(t));
  };

  return (
    <Modal label="Embed Video" onClose={onClose} className="flex h-[360px] overflow-hidden">
      <iframe
        key={src}
        src={src}
        title="Embed preview"
        className="hidden h-[360px] w-[640px] shrink-0 bg-black min-[1100px]:block"
        allow="autoplay; clipboard-write; encrypted-media; picture-in-picture"
        allowFullScreen
      />
      <div className="relative flex w-[426px] max-w-full flex-col">
        <h2 className="flex h-[57px] shrink-0 items-center px-4 text-base leading-[22px]">Embed Video</h2>
        <CloseButton onClick={onClose} />
        <div className="min-h-0 flex-1 overflow-y-auto px-4">
          <textarea
            readOnly
            value={code}
            rows={9}
            aria-label="Embed code"
            className="w-full resize-none bg-transparent font-mono text-sm leading-6 text-muted outline-none"
            onFocus={(e) => e.currentTarget.select()}
          />
          <div className="flex items-center py-2 text-sm leading-5">
            <Check checked={startAt} onChange={setStartAt}>
              <span className="text-muted">Start at</span>
            </Check>
            <input
              value={text}
              disabled={!startAt}
              aria-label="Start at"
              onChange={(e) => setText(e.target.value)}
              onBlur={commitTime}
              onKeyDown={(e) => e.key === "Enter" && commitTime()}
              className="ml-2 w-[50px] border-b border-text bg-transparent outline-none disabled:border-transparent disabled:text-muted"
            />
          </div>
          <h3 className="mt-2 text-xs leading-[18px] font-medium text-muted uppercase">Embed options</h3>
          <Check checked={controls} onChange={setControls}>
            Show player controls.
          </Check>
          <Check checked={privacy} onChange={setPrivacy}>
            Enable privacy-enhanced mode.
          </Check>
          <p className="mt-2 flex gap-4 text-sm leading-5">
            <a href="https://developers.google.com/youtube/iframe_api_reference" target="_blank" rel="noreferrer" className="text-blue">
              API Reference
            </a>
            <a href="https://developers.google.com/youtube/youtube_player_demo" target="_blank" rel="noreferrer" className="text-blue">
              Developer Sample
            </a>
          </p>
          <p className="mt-2 pb-4 text-xs leading-[18px] text-muted">
            By embedding {BRAND} videos on your site, you are agreeing to{" "}
            <a href="https://developers.google.com/youtube/terms/api-services-terms-of-service" target="_blank" rel="noreferrer" className="text-blue">
              {BRAND} API Terms of Service
            </a>
          </p>
        </div>
        <div className="flex shrink-0 justify-end border-t border-divider px-4 py-2">
          <button
            className="h-9 rounded-full border border-black/20 px-[15px] text-sm font-medium hover:bg-hover active:bg-press dark:border-white/20"
            onClick={() => {
              countElement(videoId, "share:");
              void navigator.clipboard.writeText(code).catch(() => {});
            }}
          >
            Copy
          </button>
        </div>
      </div>
    </Modal>
  );
}
