"use client";

import { useCallback, useState } from "react";
import { Icon } from "@/components/icons";
import { useDismiss } from "@/components/Menu";
import type { AdState } from "@/lib/adTypes";
import type { StudioVideo } from "@/lib/studio";

type Visibility = "public" | "unlisted" | "private" | "scheduled";
type Restriction = "copyright" | "kids" | "age";
type Values = { visibility: Visibility; restrictions: Restriction; monetization: AdState };
export type Filter =
  | { kind: "visibility"; values: Visibility[] }
  | { kind: "restrictions"; values: Restriction[] }
  | { kind: "monetization"; values: AdState[] }
  | { kind: "title" | "description"; text: string }
  | { kind: "views"; op: "gte" | "lte"; n: number };

const KINDS: [Filter["kind"], string][] = [
  ["visibility", "Visibility"],
  ["monetization", "Monetization"],
  ["restrictions", "Restrictions"],
  ["title", "Title"],
  ["description", "Description"],
  ["views", "Views"],
];
const VISIBILITY: [Visibility, string][] = [
  ["public", "Public"],
  ["unlisted", "Unlisted"],
  ["private", "Private"],
  ["scheduled", "Scheduled"],
];
const RESTRICTIONS: [Restriction, string][] = [
  ["copyright", "Copyright"],
  ["kids", "Made for kids"],
  ["age", "Age restriction"],
];

const MONETIZATION: [AdState, string][] = [
  ["on", "On"],
  ["limited", "Limited"],
  ["off", "Off"],
];
const OPTIONS: { [K in keyof Values]: [Values[K], string][] } = { visibility: VISIBILITY, restrictions: RESTRICTIONS, monetization: MONETIZATION };

export const isScheduled = (v: StudioVideo, now: number) => Boolean(v.scheduledAt || v.liveAt || (v.premiereAt && v.premiereAt > now));

export function matches(v: StudioVideo, f: Filter, now: number) {
  if (f.kind === "visibility") return f.values.some((x) => (x === "scheduled" ? isScheduled(v, now) : !v.scheduledAt && v.visibility === x));
  if (f.kind === "restrictions") return f.values.some((x) => (x === "copyright" ? Boolean(v.copyright) : x === "kids" ? v.madeForKids : v.ageRestricted));
  if (f.kind === "monetization") return f.values.includes(v.ads);
  if (f.kind === "views") return f.op === "gte" ? v.views >= f.n : v.views <= f.n;
  return (f.kind === "title" ? v.title : v.description).toLowerCase().includes(f.text.toLowerCase());
}

function label(f: Filter) {
  if ("values" in f) return `${KINDS.find(([k]) => k === f.kind)![1]}: ${OPTIONS[f.kind].filter(([k]) => (f.values as string[]).includes(k)).map(([, name]) => name).join(", ")}`;
  if (f.kind === "views") return `Views ${f.op === "gte" ? "≥" : "≤"} ${f.n.toLocaleString("en-US")}`;
  return `${f.kind === "title" ? "Title" : "Description"} contains: ${f.text}`;
}

function Editor({ kind, initial, onApply }: { kind: Filter["kind"]; initial?: Filter; onApply: (f: Filter) => void }) {
  const [values, setValues] = useState<string[]>(initial && "values" in initial ? initial.values : []);
  const [text, setText] = useState(initial && "text" in initial ? initial.text : "");
  const [op, setOp] = useState<"gte" | "lte">(initial?.kind === "views" ? initial.op : "gte");
  const [n, setN] = useState(initial?.kind === "views" ? String(initial.n) : "");
  const options = kind in OPTIONS ? OPTIONS[kind as keyof Values] : null;
  const ready = options ? values.length > 0 : kind === "views" ? n.trim() !== "" && Number(n) >= 0 : text.trim() !== "";
  const apply = () => {
    if (!ready) return;
    if (kind === "views") onApply({ kind, op, n: Math.floor(Number(n)) });
    else if (kind === "title" || kind === "description") onApply({ kind, text: text.trim() });
    else onApply({ kind, values } as Filter);
  };
  return (
    <div className="w-64 p-4">
      {options ? (
        options.map(([key, name]) => (
          <label key={key} className="flex cursor-pointer items-center gap-3 py-1.5 text-[13px]">
            <input type="checkbox" checked={values.includes(key)} onChange={(e) => setValues(e.target.checked ? [...values, key] : values.filter((x) => x !== key))} className="size-4 accent-[#065fd4]" />
            {name}
          </label>
        ))
      ) : kind === "views" ? (
        <div className="flex gap-2">
          <select value={op} onChange={(e) => setOp(e.target.value as "gte" | "lte")} className="h-9 rounded border border-studio-border bg-studio-card px-2 text-[13px]">
            <option value="gte">≥</option>
            <option value="lte">≤</option>
          </select>
          <input autoFocus type="number" min={0} value={n} onChange={(e) => setN(e.target.value)} onKeyDown={(e) => e.key === "Enter" && apply()} placeholder="Value" className="h-9 min-w-0 flex-1 rounded border border-studio-border bg-transparent px-2 text-[13px] outline-none focus:border-blue" />
        </div>
      ) : (
        <input autoFocus value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && apply()} placeholder="Contains" className="h-9 w-full rounded border border-studio-border bg-transparent px-2 text-[13px] outline-none focus:border-blue" />
      )}
      <div className="mt-3 flex justify-end">
        <button disabled={!ready} onClick={apply} className="h-8 rounded-sm px-3 text-[13px] font-medium text-blue uppercase hover:bg-blue-hover disabled:text-muted disabled:hover:bg-transparent">
          Apply
        </button>
      </div>
    </div>
  );
}

export default function ContentFilters({ partner, filters, onChange }: { partner: boolean; filters: Filter[]; onChange: (f: Filter[]) => void }) {
  const [open, setOpen] = useState<"menu" | Filter["kind"] | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const ref = useDismiss<HTMLDivElement>(open != null, close);
  const current = (kind: Filter["kind"]) => filters.find((f) => f.kind === kind);
  return (
    <div ref={ref} className="relative flex min-h-12 flex-wrap items-center gap-2 border-b border-studio-border px-4 py-2">
      <Icon name="filters" size={20} className="text-muted" />
      {filters.map((f) => (
        <span key={f.kind} className="flex h-8 items-center gap-1 rounded-full bg-chip pr-1 pl-3 text-[13px]">
          <button onClick={() => setOpen(f.kind)} className="max-w-[260px] truncate">
            {label(f)}
          </button>
          <button onClick={() => onChange(filters.filter((x) => x !== f))} aria-label={`Remove filter ${label(f)}`} className="flex size-6 items-center justify-center rounded-full hover:bg-hover">
            <Icon name="close" size={16} />
          </button>
        </span>
      ))}
      <button onClick={() => setOpen(open ? null : "menu")} className="h-8 px-1 text-[13px] text-muted hover:text-text">
        Filter
      </button>
      {open && (
        <div className="absolute top-full left-4 z-20 mt-1 rounded-lg bg-studio-card shadow-xl ring-1 ring-studio-border">
          {open === "menu" ? (
            <div className="w-56 py-2">
              {KINDS.filter(([kind]) => partner || kind !== "monetization").map(([kind, name]) => (
                <button key={kind} onClick={() => setOpen(kind)} className="block w-full px-4 py-2 text-left text-[13px] hover:bg-hover">
                  {name}
                </button>
              ))}
            </div>
          ) : (
            <Editor
              key={open}
              kind={open}
              initial={current(open)}
              onApply={(f) => {
                onChange([...filters.filter((x) => x.kind !== f.kind), f]);
                close();
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}
