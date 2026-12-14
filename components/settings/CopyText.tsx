"use client";

import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";

export default function CopyText({ text }: { text: string }) {
  return (
    <span className="flex items-center gap-2">
      <code className="rounded bg-chip px-2 py-1 text-[13px]">{text}</code>
      <button
        aria-label="Copy"
        onClick={() => {
          navigator.clipboard?.writeText(text);
          toast("Copied to clipboard");
        }}
        className="flex size-8 items-center justify-center rounded-full hover:bg-hover"
      >
        <Icon name="copy" size={18} />
      </button>
    </span>
  );
}
