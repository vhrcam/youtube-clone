"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { input } from "./styles";

const MAX = 500;
const icon = "flex size-8 shrink-0 items-center justify-center rounded-full hover:bg-hover";

export default function TagsInput({ value, onChange }: { value: string[]; onChange: (tags: string[]) => void }) {
  const [text, setText] = useState("");
  const size = value.join(",").length;
  const add = (raw: string) => {
    const next = [...value];
    for (const tag of raw.split(",").map((t) => t.trim().replace(/\s+/g, " "))) {
      if (tag && !next.some((t) => t.toLowerCase() === tag.toLowerCase()) && [...next, tag].join(",").length <= MAX) next.push(tag);
    }
    if (next.length > value.length) onChange(next);
    setText("");
  };
  return (
    <div>
      <div className={`${input} flex items-start gap-1 py-2 pr-1 pl-3`}>
        <div className="min-w-0 flex-1">
          <span className="block text-xs text-muted">Tags</span>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            {value.map((tag) => (
              <span key={tag} className="flex h-8 max-w-full items-center gap-1 rounded-lg bg-chip pr-1 pl-3 text-sm">
                <span className="truncate">{tag}</span>
                <button type="button" aria-label={`Remove ${tag}`} onClick={() => onChange(value.filter((t) => t !== tag))} className="flex size-6 shrink-0 items-center justify-center rounded-full hover:bg-hover">
                  <Icon name="close" size={16} />
                </button>
              </span>
            ))}
            <input
              value={text}
              onChange={(e) => (e.target.value.includes(",") ? add(e.target.value) : setText(e.target.value))}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  add(text);
                } else if (e.key === "Backspace" && !text) onChange(value.slice(0, -1));
              }}
              onBlur={() => add(text)}
              placeholder="Add tag"
              aria-label="Add tag"
              className="h-8 min-w-24 flex-1 bg-transparent text-base outline-none"
            />
          </div>
        </div>
        {value.length > 0 && (
          <>
            <button
              type="button"
              aria-label="Copy all tags"
              title="Copy all tags"
              onClick={() => {
                navigator.clipboard?.writeText(value.join(","));
                toast("Tags copied to clipboard");
              }}
              className={icon}
            >
              <Icon name="copy" size={20} />
            </button>
            <button type="button" aria-label="Clear all tags" title="Clear all tags" onClick={() => onChange([])} className={icon}>
              <Icon name="close" size={20} />
            </button>
          </>
        )}
      </div>
      <p className="mt-1 flex justify-between px-3 text-xs text-muted">
        <span>Enter a comma after each tag</span>
        <span>{`${size}/${MAX}`}</span>
      </p>
    </div>
  );
}
