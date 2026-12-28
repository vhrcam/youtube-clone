"use client";

import { useState } from "react";
import { toast } from "@/components/Toast";
import { saveDownloadQuality } from "@/lib/actions/settings";
import type { DownloadQuality } from "@/lib/settings";
import DownloadDialog from "./DownloadDialog";
import { type Download, type DownloadVideo, formatSize, type Options, percent, pickRung, QUALITY_LABELS, removeDownload, startDownload, useDownload } from "./downloads";
import { DownloadIcon, VerifiedIcon } from "./icons";
import Modal, { Confirm } from "./Modal";

export type DownloadProp = { user: string | null; video: DownloadVideo };

export function ProgressRing({ value, className = "" }: { value: number; className?: string }) {
  const c = 2 * Math.PI * 9;
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className}>
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2" />
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray={`${(value / 100) * c} ${c}`} transform="rotate(-90 12 12)" />
      <path fill="currentColor" d="M11.25 7.5h1.5v6.13l1.97-1.97 1.06 1.06L12 16.5l-3.78-3.78 1.06-1.06 1.97 1.97V7.5Z" />
    </svg>
  );
}

export function DownloadConfirm({ rec, onClose }: { rec: Download; onClose: () => void }) {
  const stop = rec.state !== "done";
  return (
    <Confirm
      title={stop ? "Stop downloading?" : "Delete download?"}
      action={stop ? "Stop" : "Delete"}
      onClose={onClose}
      onConfirm={async () => {
        await removeDownload(rec.user, rec.id);
        toast(stop ? "Download canceled" : "Removed from downloads");
      }}
    >
      <p><span translate="no">&ldquo;{rec.title}&rdquo;</span> will be removed from your downloads.</p>
    </Confirm>
  );
}

function QualityDialog({ options, onPick, onClose }: { options: Options; onPick: (quality: number, remember: boolean) => void; onClose: () => void }) {
  const [quality, setQuality] = useState(() => pickRung(options.rungs, "720").quality);
  const [remember, setRemember] = useState(false);
  return (
    <Modal label="Download quality" onClose={onClose} className="w-[400px]">
      <h2 className="px-6 pt-6 pb-3 text-xl font-bold">Download quality</h2>
      <div role="radiogroup" aria-label="Download quality" className="px-6">
        {options.rungs.map((r) => (
          <label key={r.quality} className="flex h-12 cursor-pointer items-center gap-4 text-sm">
            <input type="radio" name="download-quality" checked={quality === r.quality} onChange={() => setQuality(r.quality)} className="size-[18px] accent-blue" />
            <span className="flex-1">{QUALITY_LABELS[r.quality]}</span>
            <span className="text-muted">{formatSize(r.bytes)}</span>
          </label>
        ))}
        <label className="mt-2 flex cursor-pointer items-center gap-4 text-sm">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-[18px] accent-blue" />
          Remember my settings
        </label>
      </div>
      <div className="flex justify-end gap-2 px-6 pt-6 pb-4">
        <button onClick={onClose} className="h-9 rounded-full px-4 text-sm font-medium hover:bg-hover">
          Cancel
        </button>
        <button onClick={() => onPick(quality, remember)} className="h-9 rounded-full px-4 text-sm font-medium text-blue hover:bg-blue-hover">
          Download
        </button>
      </div>
    </Modal>
  );
}

export function useDownloader(download: DownloadProp | null) {
  const user = download?.user ?? null;
  const rec = useDownload(user, download?.video.id ?? "");
  const [dialog, setDialog] = useState<"upsell" | "confirm" | Options | null>(null);
  const [busy, setBusy] = useState(false);
  const close = () => setDialog(null);

  const start = (options: Options, quality: number) => {
    const rung = options.rungs.find((r) => r.quality === quality) ?? pickRung(options.rungs, options.setting);
    void startDownload(user!, download!.video, rung, options.captions);
  };

  const click = async () => {
    if (!download || busy) return;
    if (!user) return setDialog("upsell");
    if (rec) return setDialog("confirm");
    setBusy(true);
    const res = await fetch(`/api/watch/download?v=${download.video.id}`).catch(() => null);
    setBusy(false);
    if (res?.status === 403) return setDialog("upsell");
    if (!res?.ok) return toast(navigator.onLine ? "This video can't be downloaded" : "You're offline. Check your connection.");
    const options = (await res.json()) as Options;
    if (options.setting === "ask") setDialog(options);
    else start(options, pickRung(options.rungs, options.setting).quality);
  };

  const pct = rec ? percent(rec) : 0;
  const icon = !rec ? <DownloadIcon className="size-6" /> : rec.state === "done" ? <VerifiedIcon className="size-6" /> : <ProgressRing value={pct} className="size-6" />;
  const label = !rec ? "Download" : rec.state === "done" ? "Downloaded" : rec.state === "paused" ? "Paused" : `${pct}%`;
  const node =
    dialog === "upsell" ? (
      <DownloadDialog onClose={close} />
    ) : dialog === "confirm" ? (
      rec && <DownloadConfirm rec={rec} onClose={close} />
    ) : dialog ? (
      <QualityDialog
        options={dialog}
        onClose={close}
        onPick={(quality, remember) => {
          close();
          start(dialog, quality);
          if (remember) void saveDownloadQuality(String(quality) as DownloadQuality);
        }}
      />
    ) : null;
  return { rec, icon, label, click, node };
}
