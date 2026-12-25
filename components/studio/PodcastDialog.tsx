"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "@/components/Toast";
import { submitPodcastFeed } from "@/lib/actions/podcasts";
import { input, primary, secondary } from "./styles";

export default function PodcastDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    setBusy(true);
    setError(null);
    const res = await submitPodcastFeed(url);
    setBusy(false);
    if ("error" in res) return setError(res.error);
    toast(`Importing ${res.episodes} episode${res.episodes === 1 ? "" : "s"} from ${res.title}`);
    onClose();
    router.push("/studio/content?tab=podcasts");
  };
  return (
    <div className="fixed inset-0 z-[2300] flex items-center justify-center bg-scrim p-4" onClick={() => !busy && onClose()}>
      <div role="dialog" aria-label="Submit RSS feed" className="w-[560px] max-w-full rounded-2xl bg-studio-card p-6" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-xl font-medium">Submit RSS feed</h2>
        <p className="mt-2 text-[13px] leading-5 text-muted">
          We&apos;ll create a podcast playlist from your feed and upload your latest episodes as videos with your podcast artwork. New episodes are added automatically when
          your feed updates.
        </p>
        <label className="mt-5 block text-[13px] text-muted">
          RSS feed URL
          <input
            autoFocus
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && url.trim() && !busy && submit()}
            placeholder="https://example.com/podcast.rss"
            className={`${input} mt-1 w-full px-3 py-2 text-[15px] text-text`}
          />
        </label>
        {error && <p className="mt-2 text-[13px] text-[#cc0000]">{error}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <button onClick={onClose} disabled={busy} className={secondary}>
            Cancel
          </button>
          <button onClick={submit} disabled={busy || !url.trim()} className={primary}>
            {busy ? "Checking feed…" : "Submit"}
          </button>
        </div>
      </div>
    </div>
  );
}
