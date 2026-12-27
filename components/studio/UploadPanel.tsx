"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { openUpload } from "./events";
import { clearUploads, useUploads } from "./uploads";

const icon = "flex size-10 items-center justify-center rounded-full hover:bg-hover";

export default function UploadPanel() {
  const router = useRouter();
  const uploads = useUploads();
  const [small, setSmall] = useState(false);
  const done = uploads.filter((u) => u.done).length;
  const finished = done + uploads.filter((u) => u.error).length;
  const going = finished < uploads.length;
  useEffect(() => router.refresh(), [finished, router]);
  if (!uploads.length) return null;
  return (
    <div role="status" aria-label="Uploads" className="fixed right-6 bottom-0 z-[2200] w-[min(360px,calc(100vw-48px))] overflow-hidden rounded-t-2xl border border-b-0 border-studio-border bg-studio-card shadow-[0_4px_32px_0_rgba(0,0,0,0.2)]">
      <div className="flex h-14 items-center pr-2 pl-4">
        <h2 className="flex-1 text-base font-medium">{going ? `Uploading ${finished + 1} of ${uploads.length}` : `${done} upload${done === 1 ? "" : "s"} complete`}</h2>
        <button type="button" aria-label={small ? "Expand" : "Minimize"} onClick={() => setSmall(!small)} className={icon}>
          <Icon name={small ? "chevronUp" : "chevronDown"} />
        </button>
        {!going && (
          <button type="button" aria-label="Close" onClick={clearUploads} className={icon}>
            <Icon name="close" />
          </button>
        )}
      </div>
      {!small && (
        <ul className="max-h-[240px] overflow-y-auto border-t border-studio-border py-2">
          {uploads.map((u) => (
            <li key={u.key} className="flex min-h-14 items-center gap-3 px-4 py-2 text-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate">{u.name}</p>
                <p className={`text-xs ${u.error ? "text-[#ff4e45]" : "text-muted"}`}>{u.error ?? (u.done ? "Upload complete" : `${u.sent}% uploaded`)}</p>
                {!u.done && !u.error && (
                  <div className="mt-1.5 h-0.5 bg-studio-border">
                    <div className="h-full bg-text transition-[width]" style={{ width: `${u.sent}%` }} />
                  </div>
                )}
              </div>
              {u.id && !u.error && (
                <button type="button" onClick={() => openUpload(u.id!)} className="h-8 shrink-0 rounded-full bg-chip px-3 text-sm font-medium hover:bg-chip-hover">
                  Edit
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
