"use client";

import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { useOrigin } from "@/components/useOrigin";

export default function CopyLink({ label, path }: { label: string; path: string }) {
  const url = `${useOrigin()}${path}`;
  return (
    <div className="flex items-center gap-2">
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted">{label}</p>
        <a href={url} target="_blank" rel="noreferrer" className="block truncate text-base text-blue">
          {url.replace(/^https?:\/\//, "")}
        </a>
      </div>
      <button
        type="button"
        aria-label={`Copy ${label.toLowerCase()}`}
        title={`Copy ${label.toLowerCase()}`}
        onClick={() => {
          navigator.clipboard?.writeText(url);
          toast("Link copied to clipboard");
        }}
        className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover"
      >
        <Icon name="copy" />
      </button>
    </div>
  );
}
