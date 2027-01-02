"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "@/components/Toast";
import { publishPodcast } from "@/lib/actions/podcasts";
import type { StudioPlaylist } from "@/lib/studioPlaylists";
import { useCan } from "../Access";
import StudioDialog from "../StudioDialog";
import { primary, secondary } from "../styles";

export default function FeedStatus({ playlist: { id, title, feed } }: { playlist: StudioPlaylist }) {
  const router = useRouter();
  const canEdit = useCan("edit");
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  const waiting = feed?.waiting ?? 0;

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => router.refresh(), 5000);
    return () => clearInterval(timer);
  }, [waiting, router]);

  if (waiting) return <p className="mt-1 text-xs text-muted">{`Uploading ${waiting} ...`}</p>;
  if (!canEdit || !feed?.unpublished) return null;
  const publish = () =>
    start(async () => {
      const done = await publishPodcast(id).catch(() => false);
      toast(done ? "Podcast published" : "Something went wrong");
      setAsking(false);
    });
  return (
    <>
      <button type="button" onClick={() => setAsking(true)} className="mt-1 ml-auto block font-medium text-blue">
        Publish
      </button>
      {asking && (
        <StudioDialog
          title="Publish podcast?"
          width={480}
          onClose={() => setAsking(false)}
          actions={
            <>
              <button type="button" onClick={() => setAsking(false)} className={secondary}>
                Cancel
              </button>
              <button type="button" disabled={pending} onClick={publish} className={primary}>
                Publish
              </button>
            </>
          }
        >
          <p className="text-left text-sm">{`${title} and any new episodes will be public to anyone on YouTube.`}</p>
        </StudioDialog>
      )}
    </>
  );
}
