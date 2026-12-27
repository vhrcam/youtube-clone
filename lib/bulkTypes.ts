import type { VideoAds } from "./adBreaks";
import type { Details } from "./actions/studio";

export const TEXT_MODES = { replace: "Replace with", start: "Insert at beginning", end: "Insert at end", find: "Find and replace" };
export const TAG_MODES = { add: "Add", remove: "Remove", replace: "Replace all" };

export type BulkChange =
  | { kind: "text"; field: "title" | "description"; mode: keyof typeof TEXT_MODES; text: string; find: string }
  | { kind: "tags"; mode: keyof typeof TAG_MODES; tags: string[] }
  | { kind: "details"; values: Partial<Details> }
  | { kind: "ads"; values: Partial<VideoAds> };

export function applyChange(d: Details, c: Exclude<BulkChange, { kind: "ads" }>): Details {
  if (c.kind === "details") return { ...d, ...c.values };
  if (c.kind === "tags") {
    const given = new Set(c.tags.map((t) => t.toLowerCase()));
    const kept = c.mode === "replace" ? [] : d.tags.filter((t) => !given.has(t.toLowerCase()));
    return { ...d, tags: c.mode === "remove" ? kept : [...kept, ...c.tags] };
  }
  const old = d[c.field];
  const text = c.mode === "replace" ? c.text : c.mode === "start" ? c.text + old : c.mode === "end" ? old + c.text : c.find ? old.split(c.find).join(c.text) : old;
  return { ...d, [c.field]: text };
}
