"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "@/components/Toast";
import { submitPodcastFeed } from "@/lib/actions/podcasts";
import { Box } from "../DetailsForm";
import StudioDialog from "../StudioDialog";
import { primary, secondary } from "../styles";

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
    <StudioDialog
      title="Submit RSS feed"
      onClose={() => !busy && onClose()}
      actions={
        <>
          <button type="button" onClick={onClose} disabled={busy} className={secondary}>
            Cancel
          </button>
          <button type="button" onClick={submit} disabled={busy || !url.trim()} className={primary}>
            {busy ? "Checking feed…" : "Submit"}
          </button>
        </>
      }
    >
      <p className="mb-5 text-sm text-muted">
        We&apos;ll create a podcast playlist from your feed and upload your latest episodes as videos with your podcast artwork. New episodes are added automatically when your feed updates.
      </p>
      <Box label="RSS feed URL">
        <input
          autoFocus
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && url.trim() && !busy && submit()}
          placeholder="https://example.com/podcast.rss"
          className="mt-1 w-full bg-transparent text-base outline-none placeholder:text-muted"
        />
      </Box>
      {error && <p className="mt-2 text-sm text-[#cc0000] dark:text-[#ff4e45]">{error}</p>}
    </StudioDialog>
  );
}
