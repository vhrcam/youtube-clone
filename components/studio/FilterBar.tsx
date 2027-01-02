"use client";

import { useCallback, useState } from "react";
import { Icon } from "@/components/icons";
import { fit, useDismiss } from "@/components/Menu";
import { input, secondary } from "./styles";

export type Filter = { kind: string } & ({ values: string[] } | { text: string } | { op: "gte" | "lte"; n: number } | { on: true });
export type FilterKind<T> = { key: string; label: string; options?: readonly (readonly [string, string])[]; number?: boolean; flag?: boolean; not?: string; get: (row: T) => string | number | boolean | (string | false | null)[] };

export function passes<T>(row: T, kinds: FilterKind<T>[], filters: Filter[]) {
  return filters.every((f) => {
    const value = kinds.find((k) => k.key === f.kind)!.get(row);
    if ("on" in f) return Boolean(value);
    if ("values" in f) return [value].flat().some((v) => f.values.includes(v as string));
    if ("n" in f) return f.op === "gte" ? Number(value) >= f.n : Number(value) <= f.n;
    return String(value).toLowerCase().includes(f.text.toLowerCase());
  });
}

function describe<T>(kind: FilterKind<T>, f: Filter) {
  if ("on" in f) return kind.label;
  if ("values" in f) return `${kind.label}: ${kind.options!.filter(([key]) => f.values.includes(key)).map(([, name]) => name).join(", ")}`;
  if ("n" in f) return `${kind.label} ${f.op === "gte" ? "≥" : "≤"} ${f.n.toLocaleString("en-US")}`;
  return `${kind.label} contains: ${f.text}`;
}

function Editor<T>({ kind, initial, onApply }: { kind: FilterKind<T>; initial?: Filter; onApply: (f: Filter) => void }) {
  const [values, setValues] = useState(initial && "values" in initial ? initial.values : []);
  const [text, setText] = useState(initial && "text" in initial ? initial.text : "");
  const [op, setOp] = useState(initial && "op" in initial ? initial.op : "gte");
  const [n, setN] = useState(initial && "n" in initial ? String(initial.n) : "");
  const ready = kind.options ? values.length > 0 : kind.number ? n.trim() !== "" && Number(n) >= 0 : text.trim() !== "";
  const apply = () => ready && onApply({ kind: kind.key, ...(kind.options ? { values } : kind.number ? { op, n: Math.floor(Number(n)) } : { text: text.trim() }) });
  const compare = op === "gte" ? "At least" : "At most";
  return (
    <div className="w-64 p-4">
      {kind.options ? (
        kind.options.map(([key, name]) => (
          <label key={key} className="flex cursor-pointer items-center gap-3 py-1.5 text-sm">
            <input type="checkbox" checked={values.includes(key)} onChange={(e) => setValues(e.target.checked ? [...values, key] : values.filter((x) => x !== key))} className="size-4 accent-text" />
            {name}
          </label>
        ))
      ) : kind.number ? (
        <div className="flex items-center gap-2">
          <button type="button" aria-label={compare} title={compare} onClick={() => setOp(op === "gte" ? "lte" : "gte")} className={`${secondary} w-12 text-base`}>
            {op === "gte" ? "≥" : "≤"}
          </button>
          <input autoFocus type="number" min={0} value={n} onChange={(e) => setN(e.target.value)} onKeyDown={(e) => e.key === "Enter" && apply()} placeholder="Value" className={`${input} h-9 min-w-0 flex-1 px-3 text-sm`} />
        </div>
      ) : (
        <input autoFocus value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && apply()} placeholder="Contains" className={`${input} h-9 w-full px-3 text-sm`} />
      )}
      <div className="mt-3 flex justify-end">
        <button type="button" disabled={!ready} onClick={apply} className={secondary}>
          Apply
        </button>
      </div>
    </div>
  );
}

export default function FilterBar<T>({ kinds, filters, onChange, search }: { kinds: FilterKind<T>[]; filters: Filter[]; onChange: (f: Filter[]) => void; search?: { text: string; placeholder: string; onChange: (text: string) => void } }) {
  const [open, setOpen] = useState<string | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const ref = useDismiss<HTMLDivElement>(open != null, close);
  const editing = kinds.find((k) => k.key === open);
  return (
    <div ref={ref} className="relative flex min-h-14 flex-wrap items-center gap-2 py-2">
      <Icon name="filterList" className="mr-1" />
      {filters.map((f) => {
        const text = describe(kinds.find((k) => k.key === f.kind)!, f);
        return (
          <span key={f.kind} className="flex h-8 items-center gap-1 rounded-lg bg-chip pr-1 pl-3 text-sm font-medium">
            <button type="button" disabled={"on" in f} onClick={() => setOpen(f.kind)} className="max-w-[260px] truncate">
              {text}
            </button>
            <button type="button" onClick={() => onChange(filters.filter((x) => x !== f))} aria-label={`Remove filter ${text}`} className="flex size-6 items-center justify-center rounded-full hover:bg-hover">
              <Icon name="close" size={16} />
            </button>
          </span>
        );
      })}
      {search ? (
        <input
          type="search"
          value={search.text}
          onFocus={() => setOpen("menu")}
          onClick={() => setOpen("menu")}
          onChange={(e) => {
            close();
            search.onChange(e.target.value);
          }}
          placeholder={search.placeholder}
          className="h-8 min-w-[200px] flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
        />
      ) : (
        <button type="button" onClick={() => setOpen(open ? null : "menu")} className="h-8 px-1 text-sm text-muted hover:text-text">
          Filter
        </button>
      )}
      {open && (
        <div key={open} ref={fit} className="absolute top-full left-0 z-20 mt-1 overflow-y-auto rounded-lg bg-menu shadow-[0_4px_32px_0_rgba(0,0,0,0.2)]">
          {editing ? (
            <Editor
              key={open}
              kind={editing}
              initial={filters.find((f) => f.kind === open)}
              onApply={(f) => {
                onChange([...filters.filter((x) => x.kind !== f.kind), f]);
                close();
              }}
            />
          ) : (
            <div className="w-56 py-2">
              {kinds.map((k) => (
                <button
                  key={k.key}
                  type="button"
                  onClick={() => {
                    if (!k.flag) return setOpen(k.key);
                    onChange([...filters.filter((f) => f.kind !== k.key && f.kind !== k.not), { kind: k.key, on: true }]);
                    close();
                  }}
                  className="flex h-10 w-full items-center px-4 text-sm hover:bg-hover"
                >
                  {k.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
