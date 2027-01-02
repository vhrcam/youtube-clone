"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { loadClaims } from "@/lib/actions/claims";
import StudioDialog from "../StudioDialog";
import { primary } from "../styles";
import Claims, { type ClaimsData } from "./Claims";

export default function ClaimsView({ data }: { data: ClaimsData }) {
  const router = useRouter();
  return <Claims data={data} onChange={() => router.refresh()} />;
}

export function ClaimsDialog({ videoId, onClose }: { videoId: string; onClose: () => void }) {
  const [data, setData] = useState<ClaimsData | null>(null);
  const [changes, setChanges] = useState(0);
  useEffect(() => {
    loadClaims(videoId).then(setData, () => {});
  }, [videoId, changes]);
  return (
    <StudioDialog
      over={data ? `Video: ${data.video.title}` : undefined}
      title="Copyright summary and status"
      width={1040}
      scroll
      onClose={onClose}
      actions={
        <button type="button" onClick={onClose} className={primary}>
          Done
        </button>
      }
    >
      {data && <Claims data={data} onChange={() => setChanges(changes + 1)} />}
    </StudioDialog>
  );
}
